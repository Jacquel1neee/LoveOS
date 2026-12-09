import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  loadWalletOverview,
  loadWalletTransactions,
  type WalletHistoryFilter,
} from './walletService'

export function useWalletOverview(
  client: SupabaseClient | null,
  coupleId: string | null,
) {
  return useQuery({
    queryKey: ['wallet-overview', coupleId],
    enabled: Boolean(client && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Active wallet couple required')
      return loadWalletOverview(client)
    },
  })
}

export function useWalletTransactions(
  client: SupabaseClient | null,
  coupleId: string | null,
  filter: WalletHistoryFilter,
) {
  return useQuery({
    queryKey: ['wallet-transactions', coupleId, filter],
    enabled: Boolean(client && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Active wallet couple required')
      return loadWalletTransactions(client, coupleId, filter)
    },
    placeholderData: (previous) => previous,
  })
}
