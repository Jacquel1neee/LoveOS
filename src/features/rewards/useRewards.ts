import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadRewardWorkspace } from './rewardService'

export function useRewards(
  client: SupabaseClient | null,
  userId: string | null,
  coupleId: string | null,
) {
  return useQuery({
    queryKey: ['couple-rewards', userId, coupleId],
    enabled: Boolean(client && userId && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Active reward couple required')
      return loadRewardWorkspace(client, coupleId)
    },
  })
}
