import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const templateSchema = z.object({
  id: z.string(),
  name_i18n: z.record(z.string(), z.string()),
  description_i18n: z.record(z.string(), z.string()),
  category: z.string(),
  deduction_lc: z.number().int(),
  severity: z.string(),
  challenge_recommendation: z.string(),
  enabled: z.boolean(),
  sort_order: z.number().int(),
})

const agreementSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  version: z.number().int(),
  creator_user_id: z.string().uuid(),
  effective_date: z.string().nullable(),
  expiration_date: z.string().nullable(),
  status: z.enum([
    'draft','pending_approval','active','rejected','cancelled',
    'suspended','expired','superseded','archived',
  ]),
  daily_deduction_limit: z.number().int(),
  weekly_deduction_limit: z.number().int(),
  monthly_deduction_limit: z.number().int(),
  maximum_deduction_per_event: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
})

const ruleSchema = z.object({
  id: z.string().uuid(),
  agreement_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  template_id: z.string().nullable(),
  category: z.string(),
  name: z.string(),
  description: z.string(),
  applicable_participants: z.array(z.string()),
  deduction_lc: z.number().int(),
  challenge_recommendation: z.string(),
  severity: z.string(),
  effective_start: z.string().nullable(),
  effective_end: z.string().nullable(),
  status: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
})

const approvalSchema = z.object({
  agreement_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  approver_user_id: z.string().uuid(),
  state: z.enum(['approved','rejected']),
  decided_at: z.string(),
})

export type AgreementTemplate = z.infer<typeof templateSchema>
export type LoveAgreement = z.infer<typeof agreementSchema>
export type LoveAgreementRule = z.infer<typeof ruleSchema>
export type LoveAgreementApproval = z.infer<typeof approvalSchema>

export async function loadLoveRulesWorkspace(client: SupabaseClient, coupleId: string) {
  const [agreements, rules, templates, approvals] = await Promise.all([
    client.from('love_agreements').select('*').eq('couple_id', coupleId).order('version', { ascending: false }),
    client.from('love_agreement_rules').select('*').eq('couple_id', coupleId).order('created_at'),
    client.from('love_agreement_rule_templates').select('*').eq('enabled', true).order('sort_order'),
    client.from('love_agreement_approvals').select('*').eq('couple_id', coupleId).order('decided_at'),
  ])
  if (agreements.error) throw agreements.error
  if (rules.error) throw rules.error
  if (templates.error) throw templates.error
  if (approvals.error) throw approvals.error
  return {
    agreements: z.array(agreementSchema).parse(agreements.data),
    rules: z.array(ruleSchema).parse(rules.data),
    templates: z.array(templateSchema).parse(templates.data),
    approvals: z.array(approvalSchema).parse(approvals.data),
  }
}

export type AgreementRuleInput = {
  templateId?: string
  category: string
  name: string
  description: string
  applicableParticipants: string[]
  deductionLc: number
  challengeRecommendation: string
  severity: string
  effectiveStart?: string
  effectiveEnd?: string
}

export async function createLoveAgreement(
  client: SupabaseClient,
  fields: {
    title: string
    description: string
    effectiveDate: string | null
    expirationDate: string | null
    dailyLimit: number
    weeklyLimit: number
    monthlyLimit: number
    maximumEvent: number
    rules: AgreementRuleInput[]
  },
) {
  const { data, error } = await client.rpc('create_love_agreement', {
    p_idempotency_key: crypto.randomUUID(),
    p_title: fields.title,
    p_description: fields.description,
    p_effective_date: fields.effectiveDate,
    p_expiration_date: fields.expirationDate,
    p_daily_limit: fields.dailyLimit,
    p_weekly_limit: fields.weeklyLimit,
    p_monthly_limit: fields.monthlyLimit,
    p_max_event: fields.maximumEvent,
    p_rules: fields.rules.map((rule) => ({
      template_id: rule.templateId ?? null,
      category: rule.category,
      name: rule.name,
      description: rule.description,
      applicable_participants: rule.applicableParticipants,
      deduction_lc: rule.deductionLc,
      challenge_recommendation: rule.challengeRecommendation,
      severity: rule.severity,
      effective_start: rule.effectiveStart ?? null,
      effective_end: rule.effectiveEnd ?? null,
    })),
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function submitLoveAgreement(client: SupabaseClient, agreementId: string) {
  const { error } = await client.rpc('submit_love_agreement', { p_agreement_id: agreementId })
  if (error) throw error
}

export async function decideLoveAgreement(
  client: SupabaseClient,
  agreementId: string,
  approve: boolean,
) {
  const { error } = await client.rpc('decide_love_agreement', {
    p_agreement_id: agreementId,
    p_approve: approve,
  })
  if (error) throw error
}

export async function suspendLoveAgreement(client: SupabaseClient, agreementId: string) {
  const { error } = await client.rpc('suspend_love_agreement', { p_agreement_id: agreementId })
  if (error) throw error
}

export async function expireLoveAgreements(client: SupabaseClient) {
  const { data, error } = await client.rpc('expire_love_agreements')
  if (error) throw error
  return z.number().int().nonnegative().parse(data)
}

export async function amendLoveAgreement(
  client: SupabaseClient,
  agreementId: string,
  fields: {
    title: string
    description: string
    effectiveDate: string | null
    expirationDate: string | null
    dailyLimit: number
    weeklyLimit: number
    monthlyLimit: number
    maximumEvent: number
  },
) {
  const { data, error } = await client.rpc('amend_love_agreement', {
    p_agreement_id: agreementId,
    p_title: fields.title,
    p_description: fields.description,
    p_effective_date: fields.effectiveDate,
    p_expiration_date: fields.expirationDate,
    p_daily_limit: fields.dailyLimit,
    p_weekly_limit: fields.weeklyLimit,
    p_monthly_limit: fields.monthlyLimit,
    p_max_event: fields.maximumEvent,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function updateLoveAgreementRule(
  client: SupabaseClient,
  ruleId: string,
  name: string,
  description: string,
  deductionLc: number,
  challengeRecommendation: string,
) {
  const { error } = await client.rpc('update_love_agreement_rule', {
    p_rule_id: ruleId,
    p_name: name,
    p_description: description,
    p_deduction_lc: deductionLc,
    p_challenge_recommendation: challengeRecommendation,
    p_status: 'draft',
  })
  if (error) throw error
}

export async function removeLoveAgreementRule(
  client: SupabaseClient,
  ruleId: string,
) {
  const { error } = await client.rpc('remove_love_agreement_rule', {
    p_rule_id: ruleId,
  })
  if (error) throw error
}
