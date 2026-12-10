import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { expect, it } from 'vitest'

const localUrl = 'http://127.0.0.1:54321'
const password = 'LocalTest123!'

function localKeys() {
  const status = execFileSync(
    './node_modules/.bin/supabase',
    ['status', '-o', 'env'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  )
  const value = (name: string) => {
    const match = status.match(new RegExp(`^${name}="([^"]+)"`, 'm'))
    if (!match) throw new Error(`Local Supabase status is missing ${name}`)
    return match[1]
  }
  if (value('API_URL') !== localUrl)
    throw new Error('Tests require local Supabase')
  return { service: value('SERVICE_ROLE_KEY'), anon: value('ANON_KEY') }
}

it('requires a new authenticated session before deleting an account', async () => {
  const keys = localKeys()
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  const admin = createClient(localUrl, keys.service, options)
  const client = createClient(localUrl, keys.anon, options)
  const other = createClient(localUrl, keys.anon, options)
  const fixtures: { id: string; email: string; deleted: boolean }[] = []
  const allowed: string[] = []
  const errors: unknown[] = []

  try {
    for (const target of [client, other]) {
      const email = `loveos-delete-${randomUUID()}@example.test`
      const allowedResult = await admin.rpc('manage_beta_signup_allowlist', {
        candidate_email: email,
        allow_signup: true,
      })
      if (allowedResult.error) throw allowedResult.error
      allowed.push(email)
      const created = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      })
      if (created.error || !created.data.user)
        throw created.error ?? new Error('Fixture user unavailable')
      fixtures.push({ id: created.data.user.id, email, deleted: false })
      const signedIn = await target.auth.signInWithPassword({ email, password })
      if (signedIn.error) throw signedIn.error
    }

    const original = await client.auth.getSession()
    if (original.error || !original.data.session)
      throw original.error ?? new Error('Initial session unavailable')
    const oldToken = original.data.session.access_token
    const prepared = await client.rpc('prepare_account_deletion')
    if (prepared.error) throw prepared.error
    const challenge = prepared.data
    expect(typeof challenge).toBe('string')

    const stale = await client.rpc('delete_own_account', {
      challenge_id: challenge,
    })
    expect(stale.error?.message).toContain('reauthentication required')
    const otherAttempt = await other.rpc('delete_own_account', {
      challenge_id: challenge,
    })
    expect(otherAttempt.error?.message).toContain(
      'deletion challenge unavailable',
    )
    const otherSession = await other.auth.getSession()
    if (otherSession.error || !otherSession.data.session)
      throw otherSession.error ?? new Error('Second session unavailable')
    const oldOther = createClient(localUrl, keys.anon, {
      ...options,
      global: {
        headers: {
          Authorization: `Bearer ${otherSession.data.session.access_token}`,
        },
      },
    })
    const profile = await other.from('profiles').insert({
      user_id: fixtures[1].id,
      display_name: 'Synthetic account',
    })
    if (profile.error) throw profile.error
    async function expectRestricted() {
      expect((await oldOther.rpc('is_verified_account')).data).toBe(false)
      const visibleProfile = await oldOther
        .from('profiles')
        .select('user_id')
        .eq('user_id', fixtures[1].id)
      expect(visibleProfile.error).toBeNull()
      expect(visibleProfile.data).toEqual([])
      for (const name of [
        'expire_love_inventory',
        'expire_love_gift_requests',
        'expire_love_agreements',
        'expire_love_violation_reports',
        'expire_reward_redemptions',
      ]) {
        expect((await oldOther.rpc(name)).error?.message).toContain(
          'verified account required',
        )
      }
      expect(
        (await oldOther.rpc('set_love_gift_monthly_budget', { p_limit_cents: 100 }))
          .error?.message,
      ).toContain('verified account required')
      expect(
        (await oldOther.rpc('create_challenge_wheel', { p_name: 'Synthetic' }))
          .error?.message,
      ).toContain('verified account required')
      expect(
        (
          await oldOther.rpc('create_ai_mediation_request', {
            p_session_id: randomUUID(),
            p_provider: 'ollama-local',
            p_model: 'qwen3:4b',
            p_idempotency_key: randomUUID(),
          })
        ).error?.message,
      ).toContain('verified account required')
    }
    expect((await oldOther.rpc('is_verified_account')).data).toBe(true)
    const removed = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: fixtures[1].email,
      allow_signup: false,
    })
    if (removed.error) throw removed.error
    await expectRestricted()
    const restored = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: fixtures[1].email,
      allow_signup: true,
    })
    if (restored.error) throw restored.error
    expect((await oldOther.rpc('is_verified_account')).data).toBe(true)
    const revoked = await other.auth.signOut({ scope: 'global' })
    if (revoked.error) throw revoked.error
    await expectRestricted()
    expect(
      (
        await client.auth.signInWithPassword({
          email: fixtures[0].email,
          password: 'wrong-password',
        })
      ).error,
    ).not.toBeNull()
    const reauthenticated = await client.auth.signInWithPassword({
      email: fixtures[0].email,
      password,
    })
    if (reauthenticated.error) throw reauthenticated.error
    const deleted = await client.rpc('delete_own_account', {
      challenge_id: challenge,
    })
    if (deleted.error) throw deleted.error
    fixtures[0].deleted = true
    expect((await client.auth.getUser()).error).not.toBeNull()
    const oldClient = createClient(localUrl, keys.anon, {
      ...options,
      global: { headers: { Authorization: `Bearer ${oldToken}` } },
    })

    expect((await oldClient.rpc('is_verified_account')).data).toBe(false)
  } catch (error) {
    errors.push(error)
  } finally {
    for (const fixture of fixtures) {
      if (!fixture.deleted) {
        const { error } = await admin.auth.admin.deleteUser(fixture.id)
        if (error) errors.push(error)
      }
    }
    for (const email of allowed) {
      const { error } = await admin.rpc('manage_beta_signup_allowlist', {
        candidate_email: email,
        allow_signup: false,
      })
      if (error) errors.push(error)
    }
  }
  if (errors.length)
    throw new AggregateError(errors, 'Account deletion test failed')
})

it('allows a synthetic Google-only account to reauthenticate by email before deletion', async () => {
  const keys = localKeys()
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  const admin = createClient(localUrl, keys.service, options)
  const client = createClient(localUrl, keys.anon, options)
  const email = `loveos-delete-otp-${randomUUID()}@example.test`
  let userId: string | undefined
  const errors: unknown[] = []
  try {
    const allowed = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email, allow_signup: true,
    })
    if (allowed.error) throw allowed.error
    const created = await admin.auth.admin.createUser({ email, email_confirm: true })
    if (created.error || !created.data.user)
      throw created.error ?? new Error('Fixture user unavailable')
    userId = created.data.user.id
    const first = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    if (first.error) throw first.error
    const signedIn = await client.auth.verifyOtp({
      email, token: first.data.properties.email_otp, type: 'email',
    })
    if (signedIn.error) throw signedIn.error
    if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error('Invalid fixture user ID')
    execFileSync('docker', [
      'exec', 'supabase_db_LoveOS', 'psql', '-U', 'postgres', '-d', 'postgres',
      '-v', 'ON_ERROR_STOP=1', '-c',
      `delete from auth.identities where user_id = '${userId}'::uuid;
       insert into auth.identities (provider_id,user_id,identity_data,provider,created_at,updated_at)
       select id::text, id, jsonb_build_object('sub',id::text,'email',email,'email_verified',true), 'google', now(), now()
       from auth.users where id = '${userId}'::uuid;
       update auth.users set raw_app_meta_data='{"provider":"google","providers":["google"]}'::jsonb
       where id = '${userId}'::uuid;`,
    ], { stdio: 'ignore' })
    const challenge = await client.rpc('prepare_account_deletion')
    if (challenge.error) throw challenge.error
    expect((await client.rpc('delete_own_account', {
      challenge_id: challenge.data,
    })).error?.message).toContain('reauthentication required')
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const sent = await client.auth.signInWithOtp({
      email, options: { shouldCreateUser: false },
    })
    if (sent.error) throw sent.error
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const second = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    if (second.error) throw second.error
    const reauthenticated = await client.auth.verifyOtp({
      email, token: second.data.properties.email_otp, type: 'email',
    })
    if (reauthenticated.error) throw reauthenticated.error
    expect(reauthenticated.data.user?.id).toBe(userId)
    const deleted = await client.rpc('delete_own_account', { challenge_id: challenge.data })
    if (deleted.error) throw deleted.error
    userId = undefined
  } catch (error) {
    errors.push(error)
  } finally {
    if (userId) {
      const deleted = await admin.auth.admin.deleteUser(userId)
      if (deleted.error) errors.push(deleted.error)
    }
    const removed = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email, allow_signup: false,
    })
    if (removed.error) errors.push(removed.error)
  }
  if (errors.length) throw new AggregateError(errors, 'Passwordless deletion test failed')
})
