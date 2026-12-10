import { afterEach, expect, it, vi } from 'vitest'
import { loadConfigFromFile } from 'vite'

afterEach(() => vi.unstubAllEnvs())

it('rejects a privileged key in the real production build configuration', async () => {
  vi.stubEnv('VITE_HOSTED_AUTH_ENABLED', 'false')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_secret_synthetic_do_not_use')
  await expect(loadConfigFromFile(
    { command: 'build', mode: 'production' },
    'vite.config.ts',
  )).rejects.toThrow('Supabase frontend key must be a publishable or legacy anon key')
})
