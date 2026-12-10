import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { createSupabaseClient } from '../../services/supabase'
import { queryClient } from '../../services/queryClient'
import { hostedAuthConfig } from '../../config/hostedAuth'
import { AuthContext } from './AuthContext'

function localClient() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!import.meta.env.DEV || !url || !key) return null
  const parsed = new URL(url)
  if (
    parsed.protocol !== 'http:' ||
    (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost')
  ) {
    throw new Error('Development authentication requires a local Supabase URL')
  }
  return createSupabaseClient({ url, publishableKey: key }, window.localStorage)
}

const hostedConfig = import.meta.env.PROD
  ? hostedAuthConfig({
      enabled: import.meta.env.VITE_HOSTED_AUTH_ENABLED,
      origin: import.meta.env.VITE_HOSTED_AUTH_ORIGIN,
      projectRef: import.meta.env.VITE_SUPABASE_PROJECT_REF,
      url: import.meta.env.VITE_SUPABASE_URL,
      publishableKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    }, window.location.origin)
  : null
const client = hostedConfig
  ? createSupabaseClient(hostedConfig, window.localStorage)
  : localClient()

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(client !== null)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    if (!client) return
    let active = true
    const { data } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') {
        setRecovery(false)
        queryClient.clear()
      }
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ client, session, loading, recovery }}>
      {children}
    </AuthContext.Provider>
  )
}
