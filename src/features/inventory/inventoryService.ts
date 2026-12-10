import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const inventorySchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  owner_user_id: z.string().uuid(),
  voucher_type: z.enum([
    'reconciliation_voucher',
    'mission_extension_voucher',
    'mission_retry_voucher',
    'date_invitation_voucher',
    'wish_invitation_voucher',
    'companion_invitation_voucher',
    'romantic_memorial_card',
    'decorative_collectible',
  ]),
  quantity: z.number().int(),
  state: z.enum(['available', 'used', 'expired', 'revoked']),
  source_redemption_id: z.string().uuid().nullable(),
  title: z.string(),
  details: z.string(),
  expires_at: z.string().nullable(),
  acquired_at: z.string(),
  used_at: z.string().nullable(),
  updated_at: z.string(),
})

const usageSchema = z.object({
  id: z.string().uuid(),
  item_id: z.string().uuid(),
  couple_id: z.string().uuid(),
  actor_id: z.string().uuid(),
  action: z.enum(['activated', 'consumed', 'expired', 'revoked', 'effect_unavailable']),
  related_task_id: z.string().uuid().nullable(),
  notes: z.string(),
  created_at: z.string(),
})

export type InventoryItem = z.infer<typeof inventorySchema>
export type InventoryUsage = z.infer<typeof usageSchema>

export async function loadLoveInventory(client: SupabaseClient, coupleId: string) {
  const [items, usage] = await Promise.all([
    client
      .from('love_inventory_items')
      .select('*')
      .eq('couple_id', coupleId)
      .order('acquired_at', { ascending: false }),
    client
      .from('love_inventory_usage')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
  ])
  if (items.error) throw items.error
  if (usage.error) throw usage.error
  return {
    items: z.array(inventorySchema).parse(items.data),
    usage: z.array(usageSchema).parse(usage.data),
  }
}

export async function consumeLoveInventoryItem(
  client: SupabaseClient,
  itemId: string,
  taskId: string | null = null,
  proposedDueOn: string | null = null,
  reason: string | null = null,
) {
  const { error } = await client.rpc('consume_love_inventory_item', {
    p_item_id: itemId,
    p_task_id: taskId,
    p_proposed_due_on: proposedDueOn,
    p_reason: reason,
  })
  if (error) throw error
}

export async function expireLoveInventory(client: SupabaseClient) {
  const { data, error } = await client.rpc('expire_love_inventory')
  if (error) throw error
  return z.number().int().nonnegative().parse(data)
}
