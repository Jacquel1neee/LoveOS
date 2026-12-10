import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadLoveGifts } from './giftService'

export function useGifts(
  client: SupabaseClient | null,
  userId: string | null,
  coupleId: string | null,
) {
  return useQuery({
    queryKey: ['love-gifts', userId, coupleId],
    enabled: Boolean(client && userId && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Active gift couple required')
      return loadLoveGifts(client, coupleId)
    },
  })
}
