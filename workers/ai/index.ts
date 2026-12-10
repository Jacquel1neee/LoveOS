import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { CloudflareAiError, createCloudflareProvider, type AiFailureCategory, type WorkersAiBinding } from './cloudflare'
import { previousTrustedCloudAiModel, trustedCloudAiModel } from '../../src/features/ai/constants'

interface Env {
  AI: WorkersAiBinding
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  SUPABASE_SERVICE_ROLE_KEY: string
  APP_ORIGIN: string
  AI_ENABLED?: string
}

const requestSchema = z.object({ requestId: z.string().uuid() }).strict()
const claimsSchema = z.object({ sub: z.string().uuid(), session_id: z.string().uuid() })
const reservationSchema = z.discriminatedUnion('started', [
  z.object({ started: z.literal(false), reason: z.enum(['quota_exhausted', 'circuit_open']) }),
  z.object({
    started: z.literal(true),
    content: z.record(z.string(), z.unknown()),
    output_locale: z.enum(['zh-CN', 'zh-TW', 'en', 'ms']),
      model: z.enum([trustedCloudAiModel, previousTrustedCloudAiModel]),
  }),
])

function response(status: number, message: string, origin?: string, failureCategory?: AiFailureCategory) {
  return Response.json({ message }, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      vary: 'Origin',
      ...(failureCategory ? { 'x-loveos-ai-failure-category': failureCategory } : {}),
      ...(origin ? { 'access-control-allow-origin': origin } : {}),
    },
  })
}

async function readBody(request: Request): Promise<unknown> {
  if (!request.body) throw new Error('invalid request')
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > 1024) throw new Error('request too large')
      text += decoder.decode(value, { stream: true })
    }
    return JSON.parse(text + decoder.decode()) as unknown
  } finally {
    reader.releaseLock()
  }
}

function jwtClaims(token: string) {
  const parts = token.split('.')
  if (parts.length !== 3 || token.length > 8192) return null
  try {
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const decoded = atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '='))
    const parsed = claimsSchema.safeParse(JSON.parse(decoded) as unknown)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

async function handleRequest(request: Request, env: Env): Promise<Response> {
    let appOrigin: string
    try {
      const originUrl = new URL(env.APP_ORIGIN)
      const supabaseUrl = new URL(env.SUPABASE_URL)
      if (originUrl.protocol !== 'https:' || originUrl.origin !== env.APP_ORIGIN ||
          supabaseUrl.protocol !== 'https:' || !env.SUPABASE_ANON_KEY ||
          !env.SUPABASE_SERVICE_ROLE_KEY || !env.AI) {
        return response(503, 'AI service is not configured')
      }
      appOrigin = originUrl.origin
    } catch {
      return response(503, 'AI service is not configured')
    }
    if (request.headers.get('origin') !== appOrigin) return response(403, 'Origin denied')
    if (new URL(request.url).pathname !== '/ai') return response(404, 'Not found', appOrigin)
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': appOrigin,
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'authorization, content-type',
          'cache-control': 'no-store',
          vary: 'Origin',
        },
      })
    }
    if (request.method !== 'POST') return response(405, 'Method not allowed', appOrigin)
    if (env.AI_ENABLED !== 'true') return response(503, 'AI service is disabled', appOrigin)
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return response(415, 'JSON required', appOrigin)
    const authorization = request.headers.get('authorization')
    const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1]
    const claims = token ? jwtClaims(token) : null
    if (!token || !claims) return response(401, 'Authentication required', appOrigin)
    let input: z.infer<typeof requestSchema>
    try {
      input = requestSchema.parse(await readBody(request))
    } catch {
      return response(400, 'Invalid request', appOrigin)
    }
    const timeoutFetch: typeof fetch = (resource, init) => {
      const timeoutSignal = AbortSignal.timeout(10_000)
      const signal = init?.signal
        ? AbortSignal.any([init.signal, timeoutSignal])
        : timeoutSignal
      return fetch(resource, { ...init, signal })
    }
    const options = {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: timeoutFetch },
    }
    const userClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, options)
    const { data: user, error: authError } = await userClient.auth.getUser(token)
    if (authError || !user.user || user.user.id !== claims.sub)
      return response(401, 'Authentication required', appOrigin)

    const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, options)
    const args = { p_request_id: input.requestId, p_actor: claims.sub, p_session_id: claims.session_id }
    async function recordFailure(state: 'failed' | 'timed_out' | 'provider_unavailable' | 'invalid_response') {
      const failure = await admin.rpc('fail_trusted_cloud_ai', {
        p_request_id: input.requestId, p_actor: args.p_actor, p_state: state,
      })
      return !failure.error
    }
    const reservation = await admin.rpc('begin_trusted_cloud_ai', args)
    if (reservation.error) return response(403, 'AI request unavailable', appOrigin)
    const parsed = reservationSchema.safeParse(reservation.data)
    if (!parsed.success) {
      await recordFailure('failed')
      return response(503, 'AI service unavailable', appOrigin)
    }
    if (!parsed.data.started) {
      return parsed.data.reason === 'quota_exhausted'
        ? response(429, 'AI quota unavailable', appOrigin)
        : response(503, 'AI service temporarily unavailable', appOrigin)
    }
    const cleanup = await admin.rpc('expire_stale_trusted_cloud_ai')
    if (cleanup.error) {
      await recordFailure('failed')
      return response(503, 'AI service unavailable', appOrigin)
    }
    const check = await admin.rpc('check_trusted_cloud_ai', args)
    if (check.error || check.data !== true) {
      if (!await recordFailure('failed')) return response(503, 'AI service unavailable', appOrigin)
      return response(check.error ? 503 : 409, 'AI consent unavailable', appOrigin)
    }
    let result: unknown
    try {
      result = await createCloudflareProvider(env.AI, parsed.data.model).analyze(
        parsed.data.content,
        parsed.data.output_locale,
      )
    } catch (error) {
      const state = error instanceof CloudflareAiError ? error.state : 'failed'
      if (!await recordFailure(state)) return response(503, 'AI service unavailable', appOrigin)
      return response(
        state === 'timed_out' ? 504 : 502,
        'AI processing failed',
        appOrigin,
        error instanceof CloudflareAiError ? error.category : 'provider_error',
      )
    }
    const published = await admin.rpc('publish_trusted_cloud_ai', { ...args, p_result: result })
    if (published.error) {
      if (!await recordFailure('failed')) return response(503, 'AI service unavailable', appOrigin)
      return response(409, 'AI result unavailable', appOrigin)
    }
    return response(200, 'AI result saved', appOrigin)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handleRequest(request, env)
    } catch {
      return response(503, 'AI service unavailable')
    }
  },
}
