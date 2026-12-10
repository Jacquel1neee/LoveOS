import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const giftSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  requester_user_id: z.string().uuid(),
  payer_user_id: z.string().uuid(),
  recipient_user_id: z.string().uuid(),
  idempotency_key: z.string().uuid(),
  amount_cents: z.number().int(),
  currency: z.literal('MYR'),
  purpose: z.string(),
  message: z.string(),
  state: z.enum([
    'requested',
    'accepted',
    'sender_marked_paid',
    'recipient_acknowledged',
    'rejected',
    'cancelled',
    'expired',
    'disputed',
  ]),
  requested_at: z.string(),
  accepted_at: z.string().nullable(),
  sender_marked_paid_at: z.string().nullable(),
  recipient_acknowledged_at: z.string().nullable(),
  rejected_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  expired_at: z.string().nullable(),
  disputed_at: z.string().nullable(),
  expires_at: z.string(),
  updated_at: z.string(),
})

export type LoveGiftRequest = z.infer<typeof giftSchema>

export async function loadLoveGifts(client: SupabaseClient, coupleId: string) {
  const { data, error } = await client
    .from('love_gift_requests')
    .select('*')
    .eq('couple_id', coupleId)
    .order('requested_at', { ascending: false })
  if (error) throw error
  return z.array(giftSchema).parse(data)
}

export async function createLoveGiftRequest(
  client: SupabaseClient,
  payerUserId: string,
  recipientUserId: string,
  amountCents: number,
  purpose: string,
  message: string,
  idempotencyKey: string,
) {
  const { data, error } = await client.rpc('create_love_gift_request', {
    p_payer_user_id: payerUserId,
    p_recipient_user_id: recipientUserId,
    p_amount_cents: amountCents,
    p_purpose: purpose,
    p_message: message,
    p_idempotency_key: idempotencyKey,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

async function giftAction(
  client: SupabaseClient,
  functionName:
    | 'accept_love_gift_request'
    | 'reject_love_gift_request'
    | 'cancel_love_gift_request'
    | 'mark_love_gift_paid'
    | 'acknowledge_love_gift'
    | 'dispute_love_gift',
  giftId: string,
) {
  const { error } = await client.rpc(functionName, {
    p_request_id: giftId,
  })
  if (error) throw error
}

export const acceptLoveGift = (client: SupabaseClient, giftId: string) =>
  giftAction(client, 'accept_love_gift_request', giftId)
export const rejectLoveGift = (client: SupabaseClient, giftId: string) =>
  giftAction(client, 'reject_love_gift_request', giftId)
export const cancelLoveGift = (client: SupabaseClient, giftId: string) =>
  giftAction(client, 'cancel_love_gift_request', giftId)
export const markLoveGiftPaid = (client: SupabaseClient, giftId: string) =>
  giftAction(client, 'mark_love_gift_paid', giftId)
export const acknowledgeLoveGift = (client: SupabaseClient, giftId: string) =>
  giftAction(client, 'acknowledge_love_gift', giftId)
export const disputeLoveGift = (client: SupabaseClient, giftId: string) =>
  giftAction(client, 'dispute_love_gift', giftId)

export async function expireLoveGifts(client: SupabaseClient) {
  const { data, error } = await client.rpc('expire_love_gift_requests')
  if (error) throw error
  return z.number().int().nonnegative().parse(data)
}

const giftBudgetSchema = z.object({
  monthly_limit_cents: z.number().int(),
  month_spent_cents: z.number(),
  remaining_cents: z.number(),
  warning: z.boolean(),
})

export type GiftBudgetSummary = z.infer<typeof giftBudgetSchema>

export async function setLoveGiftMonthlyBudget(
  client: SupabaseClient,
  monthlyLimitCents: number,
) {
  const { error } = await client.rpc('set_love_gift_monthly_budget', {
    p_limit_cents: monthlyLimitCents,
  })
  if (error) throw error
}

export async function getLoveGiftBudgetSummary(client: SupabaseClient) {
  const { data, error } = await client.rpc('get_love_gift_budget_summary')
  if (error) throw error
  if (!Array.isArray(data) || data.length === 0) {
    return {
      monthly_limit_cents: 0,
      month_spent_cents: 0,
      remaining_cents: 0,
      warning: false,
    }
  }
  return giftBudgetSchema.parse(data[0])
}
