import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import { createAiMediationRequest } from '../../src/features/ai/aiService'
import { runTrustedCloudAi } from '../../src/features/ai/trustedCloudClient'
import worker from '../../workers/ai/index'

const localUrl = 'http://127.0.0.1:54321'
const testUrl = 'https://loveos-local.invalid'
const workerUrl = 'https://loveos-test.workers.dev/ai'
const password = 'LocalTest123!'
const options = { auth: { persistSession: false, autoRefreshToken: false } }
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

function requireSuccess<T>(value: { data: T; error: { message: string } | null }): T {
  if (value.error) throw new Error(value.error.message)
  return value.data
}

it('enforces real Auth, exact consent and withdrawal across the Worker and local database', async () => {
  const status = execFileSync('./node_modules/.bin/supabase', ['status', '-o', 'env'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  })
  const key = (name: string) => {
    const match = status.match(new RegExp(`^${name}="([^"]+)"`, 'm'))
    if (!match) throw new Error(`Local Supabase status is missing ${name}`)
    return match[1]
  }
  if (key('API_URL') !== localUrl) throw new Error('Tests require local Supabase')
  const anon = key('ANON_KEY')
  const service = key('SERVICE_ROLE_KEY')
  const admin = createClient(localUrl, service, options)
  const clients: SupabaseClient[] = []
  const users: string[] = []
  const emails: string[] = []
  const requestIds: string[] = []
  const errors: unknown[] = []
  const realFetch = globalThis.fetch

  try {
    for (let index = 0; index < 2; index++) {
      const email = `loveos-ai-${randomUUID()}@example.test`
      requireSuccess(await admin.rpc('manage_beta_signup_allowlist', {
        candidate_email: email, allow_signup: true,
      }))
      emails.push(email)
      const created = requireSuccess(await admin.auth.admin.createUser({
        email, password, email_confirm: true,
      }))
      if (!created.user) throw new Error('Fixture user unavailable')
      users.push(created.user.id)
      const client = createClient(localUrl, anon, options)
      requireSuccess(await client.auth.signInWithPassword({ email, password }))
      requireSuccess(await client.from('profiles').insert({
        user_id: created.user.id, display_name: `Synthetic ${index}`,
      }))
      clients.push(client)
    }

    const invite = requireSuccess(await clients[0].rpc('create_couple_invitation'))
    requireSuccess(await clients[1].rpc('accept_couple_invitation', {
      invitation_token: invite[0].invitation_token,
    }))
    requireSuccess(await clients[0].rpc('confirm_couple_invitation', {
      invitation_id: invite[0].invitation_id,
    }))
    const repair = requireSuccess(await clients[0].rpc('create_repair_session', {
      p_topic: 'Synthetic topic', p_message: 'Synthetic message',
      p_proposed_time: 'Later', p_issue_category: 'communication',
    }))
    requireSuccess(await clients[1].rpc('decide_repair_session', {
      p_session_id: repair, p_decision: 'accepted',
    }))
    const createRequest = async () => {
      const id = await createAiMediationRequest(
        clients[0], repair, 'cloudflare-workers-ai',
        '@cf/aisingapore/gemma-sea-lion-v4-27b-it', randomUUID(),
      )
      requestIds.push(id)
      return id
    }
    const approve = async (client: SupabaseClient, id: string) =>
      requireSuccess(await client.rpc('grant_ai_mediation_consent', { p_request_id: id }))
    const token = requireSuccess(await clients[0].auth.getSession()).session?.access_token
    const partnerToken = requireSuccess(await clients[1].auth.getSession()).session?.access_token
    if (!token || !partnerToken) throw new Error('Fixture sessions unavailable')
    const run = vi.fn().mockResolvedValue({ response: JSON.stringify(result) })
    const env = {
      AI: { run }, SUPABASE_URL: testUrl, SUPABASE_ANON_KEY: anon,
      SUPABASE_SERVICE_ROLE_KEY: service, APP_ORIGIN: 'https://loveos-test.invalid',
      AI_ENABLED: 'true',
    }
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input.toString())
      if (url.origin === testUrl) {
        url.protocol = 'http:'
        url.host = '127.0.0.1:54321'
        return realFetch(input instanceof Request ? new Request(url, input) : url, init)
      }
      if (url.href === workerUrl) {
        const request = new Request(input, init)
        const headers = new Headers(request.headers)
        headers.set('origin', env.APP_ORIGIN)
        return worker.fetch(new Request(request, { headers }), env)
      }
      if (url.origin === localUrl) return realFetch(input, init)
      throw new Error('Integration test refused a non-local request')
    })
    const invoke = (id: string, accessToken: string) => worker.fetch(new Request(
      'https://worker.invalid/ai', {
        method: 'POST',
        headers: {
          origin: env.APP_ORIGIN, authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ requestId: id }),
      },
    ), env)

    const first = await createRequest()
    await approve(clients[0], first)
    expect((await invoke(first, token)).status).toBe(403)
    await expect(runTrustedCloudAi(clients[0], workerUrl, first))
      .rejects.toThrow('Trusted AI request failed (HTTP 403)')
    expect(run).not.toHaveBeenCalled()
    await approve(clients[1], first)
    expect((await invoke(first, partnerToken)).status).toBe(403)
    await expect(runTrustedCloudAi(clients[1], workerUrl, first))
      .rejects.toThrow('Trusted AI request failed (HTTP 403)')
    const simultaneous = await Promise.allSettled([
      runTrustedCloudAi(clients[0], workerUrl, first),
      runTrustedCloudAi(clients[0], workerUrl, first),
    ])
    expect(simultaneous.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(run).toHaveBeenCalledTimes(1)
    const saved = requireSuccess(await clients[0].from('ai_mediation_requests')
      .select('state,result').eq('id', first).single())
    expect(saved.state).toBe('completed')
    expect(saved.result).toEqual(result)
    expect((await clients[0].rpc('publish_ai_mediation_result', {
      p_request_id: first, p_result: result,
    })).error).not.toBeNull()

    const second = await createRequest()
    await approve(clients[0], second)
    await approve(clients[1], second)
    run.mockImplementationOnce(async () => {
      requireSuccess(await clients[1].rpc('withdraw_ai_mediation_consent', {
        p_request_id: second,
      }))
      return { response: JSON.stringify(result) }
    })
    await expect(runTrustedCloudAi(clients[0], workerUrl, second))
      .rejects.toThrow('Trusted AI request failed (HTTP 409)')
    const withdrawn = requireSuccess(await clients[0].from('ai_mediation_requests')
      .select('state,result,canonical_content').eq('id', second).single())
    expect(withdrawn).toEqual({ state: 'consent_withdrawn', result: null, canonical_content: {} })

    const third = await createRequest()
    await approve(clients[0], third)
    await approve(clients[1], third)
    run.mockImplementationOnce(async () => {
      requireSuccess(await clients[0].auth.signOut({ scope: 'global' }))
      return { response: JSON.stringify(result) }
    })
    await expect(runTrustedCloudAi(clients[0], workerUrl, third))
      .rejects.toThrow('Trusted AI request failed (HTTP 409)')
    const revoked = requireSuccess(await clients[1].from('ai_mediation_requests')
      .select('state,result').eq('id', third).single())
    expect(revoked).toEqual({ state: 'failed', result: null })
  } catch (error) {
    errors.push(error)
  } finally {
    vi.unstubAllGlobals()
    for (const id of users) {
      const deleted = await admin.auth.admin.deleteUser(id)
      if (deleted.error) errors.push(deleted.error)
    }
    for (const email of emails) {
      const removed = await admin.rpc('manage_beta_signup_allowlist', {
        candidate_email: email, allow_signup: false,
      })
      if (removed.error) errors.push(removed.error)
    }
    for (const id of requestIds) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        errors.push(new Error('Invalid synthetic request ID'))
        continue
      }
      try {
        execFileSync('docker', [
          'exec', 'supabase_db_LoveOS', 'psql', '-U', 'postgres', '-d', 'postgres',
          '-v', 'ON_ERROR_STOP=1', '-c',
          `delete from private.cloud_ai_quota_reservations where request_id = '${id}'::uuid`,
        ], { stdio: 'ignore' })
      } catch (error) {
        errors.push(error)
      }
    }
  }
  if (errors.length) throw new AggregateError(errors, 'Cloudflare AI integration test failed')
})
