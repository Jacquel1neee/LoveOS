import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { aiOutputLocales, type AiOutputLocale } from './outputLanguage'

const aiRequestSchema = z.object({
  id: z.string().uuid(),
  session_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  requester_user_id: z.string().uuid(),
  provider: z.enum(['ollama-local', 'cloudflare-workers-ai', 'unconfigured']),
  model: z.string(),
  output_locale: z.enum(aiOutputLocales),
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
  output_locale: z.enum(aiOutputLocales),
  granted_at: z.string(),
  withdrawn_at: z.string().nullable(),
})

export type AiMediationRequest = z.infer<typeof aiRequestSchema>
export type AiConsent = z.infer<typeof consentSchema>

const suggestionSchema = z.object({
  id: z.string().uuid(),
  ai_request_id: z.string().uuid(),
  session_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  created_by: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  duration_minutes: z.number().int(),
  participant_type: z.enum(['both', 'initiator', 'recipient']),
  state: z.enum(['proposed', 'approved', 'declined', 'mission_created', 'withdrawn']),
  mission_task_id: z.string().uuid().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})

const planSchema = z.object({
  id: z.string().uuid(),
  session_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  creator_user_id: z.string().uuid(),
  title: z.string(),
  goals: z.array(z.unknown()),
  duration_days: z.number().int(),
  state: z.enum(['proposed', 'active', 'paused', 'completed', 'withdrawn', 'declined']),
  mission_ids: z.array(z.string().uuid()),
  created_at: z.string(),
  updated_at: z.string(),
})

export type AiRepairSuggestion = z.infer<typeof suggestionSchema>

export async function loadAiMediation(
  client: SupabaseClient,
  coupleId: string,
) {
  const [requests, consents, suggestions, plans] = await Promise.all([
    client
      .from('ai_mediation_requests')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
    client
      .from('ai_mediation_consents')
      .select('*')
    ,
    client
      .from('repair_ai_suggestions')
      .select('*')
      .eq('couple_id', coupleId),
    client
      .from('repair_improvement_plans')
      .select('*')
      .eq('couple_id', coupleId),
  ])
  if (requests.error) throw requests.error
  if (consents.error) throw consents.error
  if (suggestions.error) throw suggestions.error
  if (plans.error) throw plans.error
  return {
    requests: z.array(aiRequestSchema).parse(requests.data),
    consents: z.array(consentSchema).parse(consents.data),
    suggestions: z.array(suggestionSchema).parse(suggestions.data),
    plans: z.array(planSchema).parse(plans.data),
  }
}

export async function createAiMediationRequest(
  client: SupabaseClient,
  sessionId: string,
  provider: 'ollama-local' | 'cloudflare-workers-ai',
  model: string,
  idempotencyKey: string,
  outputLocale: AiOutputLocale = 'en',
) {
  const { data, error } = await client.rpc('create_ai_mediation_request', {
    p_session_id: sessionId,
    p_provider: provider,
    p_model: model,
    p_idempotency_key: idempotencyKey,
    p_output_locale: outputLocale,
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

export async function createRepairAiSuggestion(
  client: SupabaseClient,
  aiRequestId: string,
  title: string,
  description: string,
  durationMinutes: number,
  participantType: 'both' | 'initiator' | 'recipient',
) {
  const { data, error } = await client.rpc('create_repair_ai_suggestion', {
    p_ai_request_id: aiRequestId,
    p_title: title,
    p_description: description,
    p_duration_minutes: durationMinutes,
    p_participant_type: participantType,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function approveRepairAiSuggestion(
  client: SupabaseClient,
  suggestionId: string,
) {
  const { error } = await client.rpc('approve_repair_ai_suggestion', {
    p_suggestion_id: suggestionId,
  })
  if (error) throw error
}

export async function createRepairAiMission(
  client: SupabaseClient,
  suggestionId: string,
) {
  const { data, error } = await client.rpc('create_repair_ai_mission', {
    p_suggestion_id: suggestionId,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}
