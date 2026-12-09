import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { loadMissionWorkspace } from './missionService'

export function useMissions(coupleId: string | null) {
  const { client, session } = useAuth()
  return useQuery({
    queryKey: ['missions', session?.user.id, coupleId],
    enabled: Boolean(client && session?.user.id && coupleId),
    queryFn: () => {
      if (!client || !coupleId) throw new Error('Authenticated couple required')
      return loadMissionWorkspace(client, coupleId)
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  })
}
