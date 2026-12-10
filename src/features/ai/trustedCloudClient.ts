import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const requestIdSchema = z.string().uuid()
const responseSchema = z.object({ message: z.literal('AI result saved') }).strict()

export function isTrustedCloudAiEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint)
    return url.protocol === 'https:' &&
      url.hostname.endsWith('.workers.dev') &&
      !url.port && !url.username && !url.password && !url.search && !url.hash &&
      url.pathname === '/ai'
  } catch {
    return false
  }
}

export class TrustedCloudAiError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Trusted AI request failed (HTTP ${status})`)
    this.name = 'TrustedCloudAiError'
    this.status = status
  }
}

export async function runTrustedCloudAi(
  client: SupabaseClient,
  endpoint: string,
  requestId: string,
): Promise<void> {
  if (!isTrustedCloudAiEndpoint(endpoint))
    throw new Error('Invalid trusted AI endpoint')
  const url = new URL(endpoint)

  requestIdSchema.parse(requestId)
  const { data, error } = await client.auth.getSession()
  if (error || !data.session?.access_token)
    throw new Error('Authentication required for trusted AI')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 90_000)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${data.session.access_token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ requestId }),
      credentials: 'omit',
      redirect: 'error',
      signal: controller.signal,
    })
    if (response.status !== 200) throw new TrustedCloudAiError(response.status)
    if (!response.body) throw new Error('Invalid trusted AI response')
    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8', { fatal: true })
    let bytes = 0
    let text = ''
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        bytes += value.byteLength
        if (bytes > 1024) {
          controller.abort()
          throw new Error('Invalid trusted AI response')
        }
        text += decoder.decode(value, { stream: true })
      }
      text += decoder.decode()
    } finally {
      reader.releaseLock()
    }
    let result: unknown
    try {
      result = JSON.parse(text) as unknown
    } catch {
      throw new Error('Invalid trusted AI response')
    }
    if (!responseSchema.safeParse(result).success)
      throw new Error('Invalid trusted AI response')
  } finally {
    clearTimeout(timeout)
  }
}
