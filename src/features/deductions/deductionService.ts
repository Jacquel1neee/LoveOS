import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const reportSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  agreement_id: z.string().uuid(),
  rule_id: z.string().uuid(),
  reporter_user_id: z.string().uuid(),
  reported_user_id: z.string().uuid(),
  idempotency_key: z.string().uuid(),
  event_date: z.string(),
  description: z.string(),
  proposed_deduction_lc: z.number().int(),
  explanation: z.string(),
  appeal_text: z.string(),
  final_deduction_lc: z.number().int().nullable(),
  confirmation_ids: z.array(z.string().uuid()),
  state: z.enum([
    'reported','awaiting_response','explanation_submitted','disputed',
    'appeal_submitted','confirmed','deducted','rejected','cancelled',
    'expired','reversed',
  ]),
  requested_at: z.string(),
  expires_at: z.string(),
  resolved_at: z.string().nullable(),
  updated_at: z.string(),
})

const deductionSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  report_id: z.string().uuid(),
  wallet_id: z.string().uuid(),
  deducted_user_id: z.string().uuid(),
  amount_lc: z.number().int(),
  transaction_group_id: z.string().uuid(),
  reversed_at: z.string().nullable(),
  reversed_group_id: z.string().uuid().nullable(),
  created_at: z.string(),
})

export type ViolationReport = z.infer<typeof reportSchema>
export type DeductionRecord = z.infer<typeof deductionSchema>

export async function loadLoveDeductions(client: SupabaseClient, coupleId: string) {
  const [reports, deductions] = await Promise.all([
    client.from('love_violation_reports').select('*').eq('couple_id', coupleId).order('requested_at', { ascending: false }),
    client.from('love_deduction_records').select('*').eq('couple_id', coupleId).order('created_at', { ascending: false }),
  ])
  if (reports.error) throw reports.error
  if (deductions.error) throw deductions.error
  return {
    reports: z.array(reportSchema).parse(reports.data),
    deductions: z.array(deductionSchema).parse(deductions.data),
  }
}

export async function createLoveViolationReport(
  client: SupabaseClient,
  agreementId: string,
  ruleId: string,
  reportedUserId: string,
  eventDate: string,
  description: string,
  proposedDeductionLc: number,
) {
  const { data, error } = await client.rpc('create_love_violation_report', {
    p_agreement_id: agreementId,
    p_rule_id: ruleId,
    p_reported_user_id: reportedUserId,
    p_event_date: eventDate,
    p_description: description,
    p_proposed_deduction_lc: proposedDeductionLc,
    p_idempotency_key: crypto.randomUUID(),
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

async function violationAction(
  client: SupabaseClient,
  functionName:
    | 'submit_love_violation_explanation'
    | 'dispute_love_violation'
    | 'cancel_love_violation'
    | 'reject_love_violation'
    | 'confirm_love_violation_deduction'
    | 'reverse_love_violation_deduction'
    | 'expire_love_violation_reports',
  reportId?: string,
  payload?: string | number,
) {
  const args: Record<string, unknown> = {}
  if (reportId) args.p_report_id = reportId
  if (functionName === 'submit_love_violation_explanation') args.p_explanation = payload
  if (functionName === 'dispute_love_violation') args.p_appeal = payload
  if (functionName === 'confirm_love_violation_deduction') args.p_final_deduction_lc = payload
  const { data, error } = await client.rpc(functionName, args)
  if (error) throw error
  return data
}

export const submitLoveViolationExplanation = (
  client: SupabaseClient,
  reportId: string,
  explanation: string,
) => violationAction(client, 'submit_love_violation_explanation', reportId, explanation)
export const disputeLoveViolation = (
  client: SupabaseClient,
  reportId: string,
  appeal: string,
) => violationAction(client, 'dispute_love_violation', reportId, appeal)
export const cancelLoveViolation = (client: SupabaseClient, reportId: string) =>
  violationAction(client, 'cancel_love_violation', reportId)
export const rejectLoveViolation = (client: SupabaseClient, reportId: string) =>
  violationAction(client, 'reject_love_violation', reportId)
export const confirmLoveViolationDeduction = (
  client: SupabaseClient,
  reportId: string,
  finalDeductionLc: number,
) => violationAction(client, 'confirm_love_violation_deduction', reportId, finalDeductionLc)
export const reverseLoveViolationDeduction = (
  client: SupabaseClient,
  reportId: string,
) => violationAction(client, 'reverse_love_violation_deduction', reportId)
export const expireLoveViolationReports = (client: SupabaseClient) =>
  violationAction(client, 'expire_love_violation_reports')
