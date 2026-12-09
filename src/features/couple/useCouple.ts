import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { loadCoupleState } from './coupleService'

export function useCouple() {
  const { client, session } = useAuth()
  const userId = session?.user.id
  return useQuery({
    queryKey: ['couple', userId],
    enabled: Boolean(client && userId),
    queryFn: () => {
      if (!client || !userId) throw new Error('Authenticated client required')
      return loadCoupleState(client, userId)
    },
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
}
