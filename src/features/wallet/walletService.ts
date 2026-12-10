import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const walletSchema = z.object({
  wallet_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  owner_user_id: z.string().uuid().nullable(),
  wallet_type: z.enum(['personal', 'shared']),
  asset: z.literal('LC'),
  available_balance: z.number().int().nonnegative(),
  reserved_balance: z.number().int().nonnegative(),
  total_earned: z.number().int().nonnegative(),
  total_spent: z.number().int().nonnegative(),
  total_received: z.number().int().nonnegative(),
  daily_earned: z.number().int().nonnegative(),
  daily_spent: z.number().int().nonnegative(),
  weekly_earned: z.number().int().nonnegative(),
  weekly_spent: z.number().int().nonnegative(),
  monthly_earned: z.number().int().nonnegative(),
  monthly_spent: z.number().int().nonnegative(),
})

const transactionSchema = z.object({
  id: z.string().uuid(),
  wallet_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  transaction_type: z.enum([
    'mission_reward',
    'mission_bonus',
    'gift_sent',
    'gift_received',
    'shared_contribution_out',
    'shared_contribution_in',
    'reward_reservation',
    'reward_settlement',
    'reward_refund',
    'rule_deduction',
    'deduction_reversal',
  ]),
  amount: z.number().int(),
  related_record_id: z.string().uuid().nullable(),
  source_type: z.string().nullable(),
  source_id: z.string().uuid().nullable(),
  actor_id: z.string().uuid().nullable(),
  group_id: z.string().uuid().nullable(),
  message: z.string().nullable(),
  created_at: z.string(),
})

export type Wallet = z.infer<typeof walletSchema>
export type WalletTransaction = z.infer<typeof transactionSchema>
export type WalletTransactionType = WalletTransaction['transaction_type']

export type WalletHistoryFilter = {
  page: number
  transactionType: WalletTransactionType | 'all'
  from: string
  through: string
}

export async function loadWalletOverview(client: SupabaseClient) {
  const { data, error } = await client.rpc('get_wallet_overview')
  if (error) throw error
  return z.array(walletSchema).parse(data)
}

export async function loadWalletTransactions(
  client: SupabaseClient,
  coupleId: string,
  filter: WalletHistoryFilter,
) {
  const pageSize = 25
  let query = client
    .from('wallet_transactions')
    .select(
      'id,wallet_id,couple_id,transaction_type,amount,related_record_id,source_type,source_id,actor_id,group_id,message,created_at',
      { count: 'exact' },
    )
    .eq('couple_id', coupleId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(filter.page * pageSize, filter.page * pageSize + pageSize - 1)

  if (filter.transactionType !== 'all') {
    query = query.eq('transaction_type', filter.transactionType)
  }
  if (filter.from) {
    query = query.gte('created_at', new Date(`${filter.from}T00:00:00`).toISOString())
  }
  if (filter.through) {
    const nextDay = new Date(`${filter.through}T00:00:00`)
    nextDay.setDate(nextDay.getDate() + 1)
    query = query.lt('created_at', nextDay.toISOString())
  }

  const { data, error, count } = await query
  if (error) throw error
  return {
    transactions: z.array(transactionSchema).parse(data),
    total: count ?? 0,
    pageSize,
  }
}

export async function giftLoveCoins(
  client: SupabaseClient,
  recipientUserId: string,
  amount: number,
  message: string,
  idempotencyKey: string,
) {
  const { data, error } = await client.rpc('gift_love_coins', {
    p_recipient_user: recipientUserId,
    p_amount: amount,
    p_message: message,
    p_idempotency_key: idempotencyKey,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function contributeToSharedWallet(
  client: SupabaseClient,
  amount: number,
  message: string,
  idempotencyKey: string,
) {
  const { data, error } = await client.rpc('contribute_to_shared_wallet', {
    p_amount: amount,
    p_message: message,
    p_idempotency_key: idempotencyKey,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}
