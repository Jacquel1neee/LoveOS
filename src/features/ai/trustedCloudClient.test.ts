import { createClient, type Session } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isTrustedCloudAiEndpoint,
  runTrustedCloudAi,
  TrustedCloudAiError,
} from './trustedCloudClient'

const endpoint = 'https://loveos-test.workers.dev/ai'
const requestId = '10000000-0000-4000-8000-000000000001'
const session: Session = {
  access_token: 'synthetic-access-token',
  refresh_token: 'synthetic-refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
  user: {
    id: '10000000-0000-4000-8000-000000000002',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
  },
}

function clientWithSession(value: Session | null = session) {
  const client = createClient('http://127.0.0.1:54321', 'synthetic-anon-key', {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const getSession = vi.spyOn(client.auth, 'getSession')
  if (value) getSession.mockResolvedValue({ data: { session: value }, error: null })
  else getSession.mockResolvedValue({ data: { session: null }, error: null })
  return client
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('trusted cloud AI client', () => {
  it('accepts only HTTPS workers.dev endpoints with the exact AI route', () => {
    expect(isTrustedCloudAiEndpoint(endpoint)).toBe(true)
    expect(isTrustedCloudAiEndpoint('https://worker.workers.dev/other')).toBe(false)
  })

  it('sends only the request ID and session token, without following redirects', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'AI result saved' })),
    )
    vi.stubGlobal('fetch', fetchMock)
    await runTrustedCloudAi(clientWithSession(), endpoint, requestId)
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, options] = fetchMock.mock.calls[0]
    expect(url.toString()).toBe(endpoint)
    expect(options).toMatchObject({
      method: 'POST',
      headers: {
        authorization: 'Bearer synthetic-access-token',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ requestId }),
      credentials: 'omit',
      redirect: 'error',
    })
  })

  it.each([
    'http://loveos-test.workers.dev/ai',
    'https://loveos-test.workers.dev.attacker.invalid/ai',
    'https://loveos-test.workers.dev/ai?redirect=1',
    'https://loveos-test.workers.dev/not-ai',
    'https://user@loveos-test.workers.dev/ai',
  ])('rejects invalid endpoints before sending a token: %s', async (url) => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(runTrustedCloudAi(clientWithSession(), url, requestId))
      .rejects.toThrow('Invalid trusted AI endpoint')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('preserves quota response status for localized UI handling', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response('{"message":"AI quota unavailable"}', { status: 429 }),
    ))
    await expect(runTrustedCloudAi(clientWithSession(), endpoint, requestId))
      .rejects.toBeInstanceOf(TrustedCloudAiError)
    await expect(runTrustedCloudAi(clientWithSession(), endpoint, requestId))
      .rejects.toMatchObject({ status: 429 })
  })

  it('does not make a request without a session', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(runTrustedCloudAi(clientWithSession(null), endpoint, requestId))
      .rejects.toThrow('Authentication required')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects an invalid request ID without making a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(runTrustedCloudAi(clientWithSession(), endpoint, 'not-a-uuid'))
      .rejects.toThrow()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    new Response('private response', { status: 403 }),
    new Response(JSON.stringify({ message: 'AI result saved', result: {} })),
    new Response('x'.repeat(1025)),
  ])('rejects failures and invalid responses without exposing their bodies', async (response) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
    await expect(runTrustedCloudAi(clientWithSession(), endpoint, requestId))
      .rejects.toThrow(/Trusted AI request failed|Invalid trusted AI response/)
  })

  it('aborts a request that does not respond before the timeout', async () => {
    vi.useFakeTimers()
    try {
      vi.stubGlobal('fetch', vi.fn((_url: URL, options: RequestInit) =>
        new Promise((_resolve, reject) => {
          options.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
      ))
      const result = expect(runTrustedCloudAi(clientWithSession(), endpoint, requestId))
        .rejects.toThrow('aborted')
      await vi.advanceTimersByTimeAsync(90_000)
      await result
    } finally {
      vi.useRealTimers()
    }
  })
})
