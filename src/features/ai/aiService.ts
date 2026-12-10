import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const aiRequestSchema = z.object({
  id: z.string().uuid(),
  session_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  requester_user_id: z.string().uuid(),
  provider: z.enum(['ollama-local', 'cloudflare-workers-ai', 'unconfigured']),
  model: z.string(),
  content_hash: z.string(),
  canonical_content: z.unknown(),
  state: z.enum([
    'draft',
    'awaiting_consent',
    'authorized',
    'processing',
    'completed',
    'consent_withdrawn',
    'failed',
    'timed_out',
    'cancelled',
    'quota_exhausted',
    'provider_unavailable',
    'invalid_response',
  ]),
  result: z.unknown().nullable(),
  idempotency_key: z.string().uuid(),
  created_at: z.string(),
  updated_at: z.string(),
  consent_withdrawn_at: z.string().nullable(),
})

const consentSchema = z.object({
  request_id: z.string().uuid(),
  approver_user_id: z.string().uuid(),
  content_hash: z.string(),
  provider: z.string(),
  model: z.string(),
  granted_at: z.string(),
  withdrawn_at: z.string().nullable(),
})

export type AiMediationRequest = z.infer<typeof aiRequestSchema>
export type AiConsent = z.infer<typeof consentSchema>

export async function loadAiMediation(
  client: SupabaseClient,
  coupleId: string,
) {
  const [requests, consents] = await Promise.all([
    client
      .from('ai_mediation_requests')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
    client
      .from('ai_mediation_consents')
      .select('*')
  ])
  if (requests.error) throw requests.error
  if (consents.error) throw consents.error
  return {
    requests: z.array(aiRequestSchema).parse(requests.data),
    consents: z.array(consentSchema).parse(consents.data),
  }
}

export async function createAiMediationRequest(
  client: SupabaseClient,
  sessionId: string,
  provider: 'ollama-local',
  model: string,
  idempotencyKey: string,
) {
  const { data, error } = await client.rpc('create_ai_mediation_request', {
    p_session_id: sessionId,
    p_provider: provider,
    p_model: model,
    p_idempotency_key: idempotencyKey,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function grantAiConsent(
  client: SupabaseClient,
  requestId: string,
) {
  const { error } = await client.rpc('grant_ai_mediation_consent', {
    p_request_id: requestId,
  })
  if (error) throw error
}

export async function withdrawAiConsent(
  client: SupabaseClient,
  requestId: string,
) {
  const { error } = await client.rpc('withdraw_ai_mediation_consent', {
    p_request_id: requestId,
  })
  if (error) throw error
}

export async function reserveAiQuota(
  client: SupabaseClient,
  requestId: string,
) {
  const { data, error } = await client.rpc('reserve_ai_mediation_quota', {
    p_request_id: requestId,
  })
  if (error) throw error
  return z.boolean().parse(data)
}

export async function publishAiResult(
  client: SupabaseClient,
  requestId: string,
  result: unknown,
) {
  const { error } = await client.rpc('publish_ai_mediation_result', {
    p_request_id: requestId,
    p_result: result,
  })
  if (error) throw error
}
