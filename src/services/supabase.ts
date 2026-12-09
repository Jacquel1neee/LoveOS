import { createClient, type SupportedStorage } from '@supabase/supabase-js'

export interface SupabaseConfig {
  url: string
  publishableKey: string
}

/**
 * Storage is provided by the platform: native clients must use secure storage.
 * The publishable key is public; never pass a service-role key.
 */
export function createSupabaseClient(
  config: SupabaseConfig,
  storage: SupportedStorage,
) {
  const url = new URL(config.url)
  const isLoopback =
    url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(isLoopback && url.protocol === 'http:')) {
    throw new Error('Supabase URL must use HTTPS except on localhost')
  }
  if (!config.publishableKey.trim()) {
    throw new Error('Supabase publishable key is required')
  }

  return createClient(config.url, config.publishableKey, {
    auth: {
      storage,
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
}
