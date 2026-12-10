import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  createClient: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }))

import worker from '../../../workers/ai/index'

const actor = '10000000-0000-4000-8000-000000000001'
const session = '10000000-0000-4000-8000-000000000002'
const requestId = '10000000-0000-4000-8000-000000000003'
const token = `x.${btoa(JSON.stringify({ sub: actor, session_id: session }))}.x`
const result = {
  neutral_summary: 'The partners can discuss this together.',
  partner_a_perspective: '',
  partner_b_perspective: '',
  possible_misunderstandings: [],
  partner_a_needs: [],
  partner_b_needs: [],
  shared_needs: [],
  communication_suggestions: [],
  conversation_starters: [],
  suggested_apology: '',
  repair_tasks: [],
  shared_improvement_plan: [],
  follow_up_questions: [],
  safety_concerns: [],
  limitations: [],
}

function setup() {
  const run = vi.fn().mockResolvedValue({ response: JSON.stringify(result) })
  const env = {
    AI: { run },
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'synthetic-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service-key',
    APP_ORIGIN: 'https://example.pages.dev',
    AI_ENABLED: 'true',
  }
  const request = () => new Request('https://worker.example/ai', {
    method: 'POST',
    headers: {
      origin: env.APP_ORIGIN,
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ requestId }),
  })
  return { env, run, request }
}

describe('Cloudflare AI Worker', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getUser.mockResolvedValue({ data: { user: { id: actor } }, error: null })
    mocks.createClient.mockImplementation((_url: string, key: string) =>
      key === 'synthetic-anon-key'
        ? { auth: { getUser: mocks.getUser } }
        : { rpc: mocks.rpc },
    )
    mocks.rpc.mockImplementation((name: string) => {
      if (name === 'begin_trusted_cloud_ai')
        return Promise.resolve({ data: {
          started: true, content: { shared: 'synthetic' }, output_locale: 'en',
          model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
        }, error: null })
      if (name === 'check_trusted_cloud_ai')
        return Promise.resolve({ data: true, error: null })
      return Promise.resolve({ data: null, error: null })
    })
  })

  it('keeps hosted inference disabled unless explicitly enabled', async () => {
    const { env, run, request } = setup()
    env.AI_ENABLED = 'false'
    const response = await worker.fetch(request(), env)
    expect(response.status).toBe(503)
    expect(mocks.createClient).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
  })

  it('authenticates, reserves, rechecks, and publishes a validated result', async () => {
    const { env, run, request } = setup()
    const response = await worker.fetch(request(), env)
    expect(response.status).toBe(200)
    expect(mocks.getUser).toHaveBeenCalledWith(token)
    expect(mocks.rpc.mock.calls.map(([name]) => name)).toEqual([
      'begin_trusted_cloud_ai', 'expire_stale_trusted_cloud_ai',
      'check_trusted_cloud_ai', 'publish_trusted_cloud_ai',
    ])
    expect(run).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenLastCalledWith('publish_trusted_cloud_ai', {
      p_request_id: requestId, p_actor: actor, p_session_id: session, p_result: result,
    })
  })

  it('never invokes the provider when consent is withdrawn before recheck', async () => {
    const { env, run, request } = setup()
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(
      name === 'begin_trusted_cloud_ai'
        ? { data: {
            started: true, content: {}, output_locale: 'en',
            model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          }, error: null }
        : { data: false, error: null },
    ))
    expect((await worker.fetch(request(), env)).status).toBe(409)
    expect(run).not.toHaveBeenCalled()
  })

  it('does not publish when consent is withdrawn during inference', async () => {
    const { env, request } = setup()
    mocks.rpc.mockImplementation((name: string) => {
      if (name === 'begin_trusted_cloud_ai')
        return Promise.resolve({ data: {
          started: true, content: {}, output_locale: 'en',
          model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
        }, error: null })
      if (name === 'check_trusted_cloud_ai')
        return Promise.resolve({ data: true, error: null })
      return Promise.resolve({
        data: null,
        error: name === 'publish_trusted_cloud_ai' ? { message: 'unavailable' } : null,
      })
    })
    expect((await worker.fetch(request(), env)).status).toBe(409)
  })

  it('rejects invalid authentication without touching the service role or provider', async () => {
    const { env, run, request } = setup()
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'invalid' } })
    expect((await worker.fetch(request(), env)).status).toBe(401)
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
  })

  it('does not expose provider errors and records the failure', async () => {
    const { env, run, request } = setup()
    run.mockRejectedValue(new Error('synthetic private data'))
    const response = await worker.fetch(request(), env)
    expect(response.status).toBe(502)
    expect(response.headers.get('x-loveos-ai-failure-category')).toBe('provider_error')
    expect(await response.text()).not.toContain('synthetic private data')
    expect(mocks.rpc).toHaveBeenLastCalledWith('fail_trusted_cloud_ai', {
      p_request_id: requestId, p_actor: actor, p_state: 'provider_unavailable',
    })
  })

  it('returns quota and circuit-breaker outcomes without invoking inference', async () => {
    const { env, run, request } = setup()
    mocks.rpc.mockResolvedValue({
      data: { started: false, reason: 'quota_exhausted' }, error: null,
    })
    expect((await worker.fetch(request(), env)).status).toBe(429)
    expect(run).not.toHaveBeenCalled()

    mocks.rpc.mockResolvedValue({
      data: { started: false, reason: 'circuit_open' }, error: null,
    })
    expect((await worker.fetch(request(), env)).status).toBe(503)
    expect(run).not.toHaveBeenCalled()
  })
})
