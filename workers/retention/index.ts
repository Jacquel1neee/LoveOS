import { z } from 'zod'

interface Env {
  RETENTION_ENABLED: string
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY: string
}

const cleanupResult = z.array(z.object({
  expired_challenges_deleted: z.number().int().nonnegative(),
  resolved_reports_deleted: z.number().int().nonnegative(),
})).length(1)
const expiredAiResult = z.number().int().nonnegative()

export default {
  async scheduled(_event: unknown, env: Env): Promise<void> {
    if (env.RETENTION_ENABLED === 'false') {
      console.info('Scheduled retention cleanup is disabled')
      return
    }
    if (env.RETENTION_ENABLED !== 'true') {
      throw new Error('Invalid retention configuration')
    }

    let url: URL
    try {
      url = new URL(env.SUPABASE_URL)
    } catch {
      throw new Error('Invalid retention configuration')
    }
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co') ||
        url.origin !== env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Invalid retention configuration')
    }

    try {
      async function invokeCleanup(name: string): Promise<unknown> {
        const response = await fetch(new URL(`/rest/v1/rpc/${name}`, url), {
          method: 'POST',
          headers: {
            apikey: env.SUPABASE_SERVICE_ROLE_KEY,
            authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
            'content-type': 'application/json',
          },
          body: '{}',
          redirect: 'error',
          signal: AbortSignal.timeout(10_000),
        })
        if (!response.ok) throw new Error('Cleanup request failed')
        return response.json()
      }

      cleanupResult.parse(await invokeCleanup('cleanup_private_beta_retention'))
      expiredAiResult.parse(await invokeCleanup('expire_stale_trusted_cloud_ai'))
    } catch {
      throw new Error('Scheduled retention cleanup failed')
    }
  },
}
