import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from '../../workers/retention/index'

const enabled = {
  RETENTION_ENABLED: 'true',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service-key',
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('scheduled retention worker', () => {
  it('does nothing when explicitly disabled', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'info').mockImplementation(() => {})
    await worker.scheduled({}, { ...enabled, RETENTION_ENABLED: 'false' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('calls both service-only cleanup operations with redirects disabled', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        expired_challenges_deleted: 2, resolved_reports_deleted: 1,
      }])))
      .mockResolvedValueOnce(new Response('3'))
    vi.stubGlobal('fetch', fetchMock)
    await worker.scheduled({}, enabled)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls.map(([url]) => url.toString())).toEqual([
      'https://example.supabase.co/rest/v1/rpc/cleanup_private_beta_retention',
      'https://example.supabase.co/rest/v1/rpc/expire_stale_trusted_cloud_ai',
    ])
    for (const [, options] of fetchMock.mock.calls) {
      expect(options).toMatchObject({
        method: 'POST', redirect: 'error', body: '{}',
        headers: {
          apikey: enabled.SUPABASE_SERVICE_ROLE_KEY,
          authorization: `Bearer ${enabled.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      })
    }
  })

  it.each([
    { ...enabled, RETENTION_ENABLED: '' },
    { ...enabled, SUPABASE_URL: 'http://example.supabase.co' },
    { ...enabled, SUPABASE_URL: 'https://example.supabase.co.attacker.invalid' },
    { ...enabled, SUPABASE_URL: 'https://example.supabase.co/path' },
    { ...enabled, SUPABASE_SERVICE_ROLE_KEY: '' },
  ])('rejects invalid configuration before making a request', async (env) => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(worker.scheduled({}, env)).rejects.toThrow('Invalid retention configuration')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    () => Promise.resolve(new Response('secret details', { status: 500 })),
    () => Promise.resolve(new Response('{}')),
    () => Promise.reject(new Error('secret details')),
  ])('surfaces failures without exposing provider details', async (failure) => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(failure))
    await expect(worker.scheduled({}, enabled)).rejects.toThrow('Scheduled retention cleanup failed')
  })

  it.each([
    () => Promise.resolve(new Response('private details', { status: 500 })),
    () => Promise.resolve(new Response('null')),
    () => Promise.resolve(new Response('-1')),
    () => Promise.reject(new Error('private details')),
  ])('reports AI cleanup failures after the first cleanup succeeds', async (failure) => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        expired_challenges_deleted: 1, resolved_reports_deleted: 0,
      }])))
      .mockImplementationOnce(failure)
    vi.stubGlobal('fetch', fetchMock)
    await expect(worker.scheduled({}, enabled)).rejects.toThrow('Scheduled retention cleanup failed')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
