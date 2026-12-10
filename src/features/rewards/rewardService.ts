import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const localizedTextSchema = z.record(z.string(), z.string())

const templateSchema = z.object({
  id: z.string(),
  name_i18n: localizedTextSchema,
  description_i18n: localizedTextSchema,
  consent_requirements_i18n: localizedTextSchema,
  category: z.string(),
  icon: z.string(),
  price_lc: z.number().int().positive(),
  rarity: z.string(),
  requires_consent: z.boolean(),
  enabled: z.boolean(),
  sort_order: z.number().int(),
})

const rewardSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  created_by: z.string().uuid(),
  responsible_user_id: z.string().uuid(),
  source_template_id: z.string().nullable(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  icon: z.string(),
  price_lc: z.number().int(),
  stock_quantity: z.number().int().nullable(),
  stock_reserved: z.number().int(),
  unlimited_stock: z.boolean(),
  rarity: z.string(),
  is_enabled: z.boolean(),
  starts_on: z.string().nullable(),
  expires_on: z.string().nullable(),
  redemption_instructions: z.string(),
  fulfillment_requirements: z.string(),
  requires_consent: z.boolean(),
  consent_requirements: z.string(),
  archived_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})

export type RewardTemplate = z.infer<typeof templateSchema>
export type CoupleReward = z.infer<typeof rewardSchema>
const redemptionSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  reward_id: z.string().uuid(),
  requester_user_id: z.string().uuid(),
  responsible_user_id: z.string().uuid(),
  idempotency_key: z.string().uuid(),
  state: z.enum([
    'requested',
    'accepted',
    'fulfillment_submitted',
    'fulfilled',
    'rejected',
    'cancelled',
    'expired',
    'refunded',
    'disputed',
  ]),
  snapshot_name: z.string(),
  snapshot_description: z.string(),
  snapshot_price_lc: z.number().int(),
  snapshot_responsible_user_id: z.string().uuid(),
  snapshot_redemption_instructions: z.string(),
  snapshot_consent_requirements: z.string(),
  fulfillment_notes: z.string(),
  settlement_group_id: z.string().uuid().nullable(),
  refund_group_id: z.string().uuid().nullable(),
  requested_at: z.string(),
  accepted_at: z.string().nullable(),
  fulfillment_submitted_at: z.string().nullable(),
  fulfilled_at: z.string().nullable(),
  rejected_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  expired_at: z.string().nullable(),
  refunded_at: z.string().nullable(),
  disputed_at: z.string().nullable(),
  expires_at: z.string(),
  updated_at: z.string(),
})

export type RewardRedemption = z.infer<typeof redemptionSchema>

export type RewardFields = {
  templateId: string | null
  responsibleUserId: string
  name: string
  description: string
  category: string
  icon: string
  priceLc: number
  stockQuantity: number | null
  unlimitedStock: boolean
  rarity: string
  startsOn: string | null
  expiresOn: string | null
  redemptionInstructions: string
  fulfillmentRequirements: string
  requiresConsent: boolean
  consentRequirements: string
}

export async function loadRewardWorkspace(
  client: SupabaseClient,
  coupleId: string,
) {
  const [rewards, templates, redemptions] = await Promise.all([
    client
      .from('couple_rewards')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
    client
      .from('reward_templates')
      .select('*')
      .eq('enabled', true)
      .order('sort_order'),
    client
      .from('reward_redemptions')
      .select('*')
      .eq('couple_id', coupleId)
      .order('requested_at', { ascending: false }),
  ])
  if (rewards.error) throw rewards.error
  if (templates.error) throw templates.error
  if (redemptions.error) throw redemptions.error
  return {
    rewards: z.array(rewardSchema).parse(rewards.data),
    templates: z.array(templateSchema).parse(templates.data),
    redemptions: z.array(redemptionSchema).parse(redemptions.data),
  }
}

export async function createCoupleReward(
  client: SupabaseClient,
  fields: RewardFields,
) {
  const { data, error } = await client.rpc('create_couple_reward', {
    p_template_id: fields.templateId,
    ...rewardFieldsToRpc(fields),
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function importRewardTemplate(
  client: SupabaseClient,
  templateId: string,
  locale: string,
  responsibleUserId: string,
) {
  const { data, error } = await client.rpc('import_reward_template', {
    p_template_id: templateId,
    p_locale: locale,
    p_responsible_user_id: responsibleUserId,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function updateCoupleReward(
  client: SupabaseClient,
  rewardId: string,
  fields: RewardFields,
) {
  const { error } = await client.rpc('update_couple_reward', {
    p_reward_id: rewardId,
    ...rewardFieldsToRpc(fields),
  })
  if (error) throw error
}

export async function duplicateCoupleReward(
  client: SupabaseClient,
  rewardId: string,
  name: string,
) {
  const { data, error } = await client.rpc('duplicate_couple_reward', {
    p_reward_id: rewardId,
    p_name: name,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function setCoupleRewardEnabled(
  client: SupabaseClient,
  rewardId: string,
  enabled: boolean,
) {
  const { error } = await client.rpc('set_couple_reward_enabled', {
    p_reward_id: rewardId,
    p_enabled: enabled,
  })
  if (error) throw error
}

export async function archiveCoupleReward(
  client: SupabaseClient,
  rewardId: string,
) {
  const { error } = await client.rpc('archive_couple_reward', {
    p_reward_id: rewardId,
  })
  if (error) throw error
}

export async function redeemCoupleReward(
  client: SupabaseClient,
  rewardId: string,
  idempotencyKey: string,
) {
  const { data, error } = await client.rpc('redeem_couple_reward', {
    p_reward_id: rewardId,
    p_idempotency_key: idempotencyKey,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function acceptRewardRedemption(
  client: SupabaseClient,
  redemptionId: string,
) {
  const { error } = await client.rpc('accept_reward_redemption', {
    p_redemption_id: redemptionId,
  })
  if (error) throw error
}

export async function rejectRewardRedemption(
  client: SupabaseClient,
  redemptionId: string,
) {
  const { error } = await client.rpc('reject_reward_redemption', {
    p_redemption_id: redemptionId,
  })
  if (error) throw error
}

export async function cancelRewardRedemption(
  client: SupabaseClient,
  redemptionId: string,
) {
  const { error } = await client.rpc('cancel_reward_redemption', {
    p_redemption_id: redemptionId,
  })
  if (error) throw error
}

export async function submitRewardFulfillment(
  client: SupabaseClient,
  redemptionId: string,
  notes: string,
) {
  const { error } = await client.rpc('submit_reward_fulfillment', {
    p_redemption_id: redemptionId,
    p_notes: notes,
  })
  if (error) throw error
}

export async function confirmRewardRedemption(
  client: SupabaseClient,
  redemptionId: string,
) {
  const { error } = await client.rpc('confirm_reward_redemption', {
    p_redemption_id: redemptionId,
  })
  if (error) throw error
}

export async function expireRewardRedemptions(client: SupabaseClient) {
  const { data, error } = await client.rpc('expire_reward_redemptions')
  if (error) throw error
  return z.number().int().nonnegative().parse(data)
}

export async function refundRewardRedemption(
  client: SupabaseClient,
  redemptionId: string,
) {
  const { error } = await client.rpc('refund_reward_redemption', {
    p_redemption_id: redemptionId,
  })
  if (error) throw error
}

function rewardFieldsToRpc(fields: RewardFields) {
  return {
    p_name: fields.name,
    p_description: fields.description,
    p_category: fields.category,
    p_icon: fields.icon,
    p_price_lc: fields.priceLc,
    p_stock_quantity: fields.stockQuantity,
    p_unlimited_stock: fields.unlimitedStock,
    p_rarity: fields.rarity,
    p_starts_on: fields.startsOn,
    p_expires_on: fields.expiresOn,
    p_redemption_instructions: fields.redemptionInstructions,
    p_fulfillment_requirements: fields.fulfillmentRequirements,
    p_requires_consent: fields.requiresConsent,
    p_consent_requirements: fields.consentRequirements,
    p_responsible_user_id: fields.responsibleUserId,
  }
}
