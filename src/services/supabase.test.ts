import { describe, expect, it } from 'vitest'
import { createSupabaseClient } from './supabase'

const storage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
}

describe('Supabase client configuration', () => {
  it('rejects insecure remote endpoints and missing public keys', () => {
    expect(() =>
      createSupabaseClient(
        { url: 'http://example.test', publishableKey: 'key' },
        storage,
      ),
    ).toThrow('HTTPS')
    expect(() =>
      createSupabaseClient(
        { url: 'https://example.test', publishableKey: '' },
        storage,
      ),
    ).toThrow('publishable key')
  })

  it('permits a local development endpoint', () => {
    expect(() =>
      createSupabaseClient(
        { url: 'http://127.0.0.1:54321', publishableKey: 'key' },
        storage,
      ),
    ).not.toThrow()
  })
})
