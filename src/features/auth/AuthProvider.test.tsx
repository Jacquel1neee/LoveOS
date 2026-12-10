import { afterEach, describe, expect, it, vi } from 'vitest'

const createClient = vi.hoisted(() => vi.fn())
vi.mock('../../services/supabase', () => ({ createSupabaseClient: createClient }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
  createClient.mockReset()
})

describe('hosted Auth client release gate', () => {
  it('does not create a production client when the release flag is absent', async () => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_HOSTED_AUTH_ENABLED', '')
    vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefghijklmnopqrst.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_example')
    await import('./AuthProvider')
    expect(createClient).not.toHaveBeenCalled()
  })

  it('creates a client only for the configured production origin and project', async () => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_HOSTED_AUTH_ENABLED', 'true')
    vi.stubEnv('VITE_HOSTED_AUTH_ORIGIN', 'https://loveos-example.pages.dev')
    vi.stubEnv('VITE_SUPABASE_PROJECT_REF', 'abcdefghijklmnopqrst')
    vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefghijklmnopqrst.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_example')
    const storage = {}
    vi.stubGlobal('window', {
      location: { origin: 'https://loveos-example.pages.dev' },
      localStorage: storage,
    })
    await import('./AuthProvider')
    expect(createClient).toHaveBeenCalledWith({
      url: 'https://abcdefghijklmnopqrst.supabase.co',
      publishableKey: 'sb_publishable_example',
    }, storage)
  })
})
