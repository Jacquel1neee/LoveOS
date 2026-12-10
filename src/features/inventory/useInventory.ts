import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadLoveInventory } from './inventoryService'

export function useInventory(
  client: SupabaseClient | null,
  userId: string | null,
  coupleId: string | null,
) {
  return useQuery({
    queryKey: ['love-inventory', userId, coupleId],
    enabled: Boolean(client && userId && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Active inventory couple required')
      return loadLoveInventory(client, coupleId)
    },
  })
}
