import { describe, expect, it } from 'vitest'
import { hostedAuthConfig, validateHostedAuthBuild } from './hostedAuth'

const origin = 'https://loveos-example.pages.dev'
const config = {
  enabled: 'true',
  origin,
  projectRef: 'abcdefghijklmnopqrst',
  url: 'https://abcdefghijklmnopqrst.supabase.co',
  publishableKey: 'sb_publishable_example',
}

describe('hosted authentication configuration', () => {
  it('is disabled unless explicitly enabled', () => {
    expect(hostedAuthConfig({}, origin)).toBeNull()
    expect(hostedAuthConfig({ ...config, enabled: 'false' }, origin)).toBeNull()
  })

  it('accepts a pinned Pages origin, Supabase project and public key', () => {
    expect(hostedAuthConfig(config, origin)).toEqual({
      url: config.url,
      publishableKey: config.publishableKey,
    })
    const anon = `header.${btoa(JSON.stringify({ role: 'anon' }))}.signature`
    expect(hostedAuthConfig({ ...config, publishableKey: anon }, origin)?.publishableKey).toBe(anon)
  })

  it('rejects mismatched origins, projects and privileged or malformed keys', () => {
    for (const invalid of [
      { origin: 'https://other.pages.dev' },
      { origin: 'http://loveos-example.pages.dev' },
      { url: 'https://otherproject.supabase.co' },
      { url: `${config.url}/auth/v1` },
      { projectRef: 'invalid' },
      { publishableKey: 'sb_secret_do-not-use' },
      { publishableKey: `header.${btoa(JSON.stringify({ role: 'service_role' }))}.signature` },
      { publishableKey: 'not-a-key' },
    ]) {
      expect(() => hostedAuthConfig({ ...config, ...invalid }, origin)).toThrow(
        'Invalid hosted authentication configuration',
      )
    }
    expect(() => hostedAuthConfig(
      { ...config, origin: 'https://other.example.com' },
      'https://other.example.com',
    )).toThrow('Invalid hosted authentication configuration')
    expect(() => hostedAuthConfig(
      { ...config, origin: 'http://loveos-example.pages.dev' },
      'http://loveos-example.pages.dev',
    )).toThrow('Invalid hosted authentication configuration')
  })

  it('rejects privileged frontend keys before building even when hosted Auth is disabled', () => {
    expect(() => validateHostedAuthBuild({ publishableKey: 'sb_secret_do-not-use' })).toThrow(
      'Supabase frontend key must be a publishable or legacy anon key',
    )
    expect(() => validateHostedAuthBuild({
      publishableKey: `header.${btoa(JSON.stringify({ role: 'service_role' }))}.signature`,
    })).toThrow('Supabase frontend key must be a publishable or legacy anon key')
    expect(() => validateHostedAuthBuild({ enabled: 'true' })).toThrow(
      'Invalid hosted authentication configuration',
    )
    expect(() => validateHostedAuthBuild(config)).not.toThrow()
    expect(() => validateHostedAuthBuild({})).not.toThrow()
  })
})
