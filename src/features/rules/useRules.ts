import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadLoveRulesWorkspace } from './ruleService'

export function useRules(
  client: SupabaseClient | null,
  userId: string | null,
  coupleId: string | null,
) {
  return useQuery({
    queryKey: ['love-rules', userId, coupleId],
    enabled: Boolean(client && userId && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Active agreement couple required')
      return loadLoveRulesWorkspace(client, coupleId)
    },
  })
}
