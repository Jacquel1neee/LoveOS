import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadLoveDeductions } from './deductionService'

export function useDeductions(
  client: SupabaseClient | null,
  userId: string | null,
  coupleId: string | null,
) {
  return useQuery({
    queryKey: ['love-deductions', userId, coupleId],
    enabled: Boolean(client && userId && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Active deduction couple required')
      return loadLoveDeductions(client, coupleId)
    },
  })
}
