import type { SupabaseConfig } from '../services/supabase.js'

interface HostedAuthEnvironment {
  enabled?: string
  origin?: string
  projectRef?: string
  url?: string
  publishableKey?: string
}

function isPublicKey(key: string): boolean {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true
  const parts = key.split('.')
  if (parts.length !== 3) return false
  try {
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload: unknown = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')))
    return typeof payload === 'object' && payload !== null &&
      'role' in payload && payload.role === 'anon'
  } catch {
    return false
  }
}

export function hostedAuthConfig(
  env: HostedAuthEnvironment,
  currentOrigin: string,
): SupabaseConfig | null {
  if (env.enabled !== 'true') return null
  const { origin, projectRef, url, publishableKey } = env
  if (!projectRef || !/^[a-z0-9]{20}$/.test(projectRef) ||
      url !== `https://${projectRef}.supabase.co` ||
      !origin || origin !== currentOrigin ||
      !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.pages\.dev$/.test(origin) ||
      !publishableKey || !isPublicKey(publishableKey)) {
    throw new Error('Invalid hosted authentication configuration')
  }
  return { url, publishableKey }
}

export function validateHostedAuthBuild(env: HostedAuthEnvironment): void {
  if (env.publishableKey && !isPublicKey(env.publishableKey)) {
    throw new Error('Supabase frontend key must be a publishable or legacy anon key')
  }
  if (env.enabled === 'true') hostedAuthConfig(env, env.origin ?? '')
}
