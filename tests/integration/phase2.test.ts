import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { expect, it } from 'vitest'
import { loadCoupleState } from '../../src/features/couple/coupleService'

const localUrl = 'http://127.0.0.1:54321'
const mailUrl = 'http://127.0.0.1:54324'
const password = 'LocalTest123!'

function localKeys() {
  const status = execFileSync(
    './node_modules/.bin/supabase',
    ['status', '-o', 'env'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  )
  const value = (name: string) => {
    const match = status.match(new RegExp(`^${name}="([^"]+)"`, 'm'))
    if (!match) throw new Error(`Local Supabase status is missing ${name}`)
    return match[1]
  }
  if (value('API_URL') !== localUrl)
    throw new Error('Tests require the local Supabase stack')
  return { anon: value('ANON_KEY'), service: value('SERVICE_ROLE_KEY') }
}

function requireSuccess<T>(result: {
  data: T
  error: { message: string } | null
}): T {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

async function confirmEmail(email: string) {
  const response = await fetch(`${mailUrl}/api/v1/messages`)
  if (!response.ok) throw new Error('Cannot read local test mailbox')
  const listing: { messages: { ID: string; To: { Address: string }[] }[] } =
    await response.json()
  const message = listing.messages.find((item) =>
    item.To.some((recipient) => recipient.Address === email),
  )
  if (!message) throw new Error('Local confirmation email not found')
  const detailResponse = await fetch(`${mailUrl}/api/v1/message/${message.ID}`)
  if (!detailResponse.ok)
    throw new Error('Cannot read local confirmation email')
  const detail: { HTML: string } = await detailResponse.json()
  const link = detail.HTML.match(/href="([^"]+\/auth\/v1\/verify\?[^"]+)"/)?.[1]
  if (!link) throw new Error('Local confirmation link not found')
  const url = new URL(link.replaceAll('&amp;', '&'))
  if (url.origin !== localUrl || url.pathname !== '/auth/v1/verify') {
    throw new Error('Unexpected confirmation URL')
  }
  const verification = await fetch(url, { redirect: 'manual' })
  if (verification.status !== 302 && verification.status !== 303) {
    throw new Error(`Confirmation returned HTTP ${verification.status}`)
  }
}

it('verifies email and isolates two independently authenticated couples', async () => {
  const keys = localKeys()
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  const admin = createClient(localUrl, keys.service, options)
  const clients: SupabaseClient[] = []
  const users: string[] = []
  const allowedEmails: string[] = []
  const errors: unknown[] = []
  let missionId: string | null = null

  try {
    const denied = await createClient(localUrl, keys.anon, options).auth.signUp({
      email: `loveos-denied-${randomUUID()}@example.test`,
      password,
    })
    expect(denied.error).not.toBeNull()
    expect(denied.data.user).toBeNull()

    for (let index = 0; index < 4; index++) {
      const email = `loveos-integration-${randomUUID()}@example.test`
      requireSuccess(
        await admin.rpc('manage_beta_signup_allowlist', {
          candidate_email: email,
          allow_signup: true,
        }),
      )
      allowedEmails.push(email)
      const client = createClient(localUrl, keys.anon, options)
      const signup = requireSuccess(
        await client.auth.signUp({ email, password }),
      )
      if (!signup.user) throw new Error('Signup did not create a user')
      users.push(signup.user.id)
      expect(signup.session).toBeNull()
      expect(
        (await client.auth.signInWithPassword({ email, password })).error,
      ).not.toBeNull()
      await confirmEmail(email)
      requireSuccess(await client.auth.signInWithPassword({ email, password }))
      requireSuccess(
        await client
          .from('profiles')
          .insert({ user_id: signup.user.id, display_name: `User ${index}` }),
      )
      clients.push(client)
      expect((await loadCoupleState(client, signup.user.id)).couple).toBeNull()
    }

    for (const [creator, recipient] of [
      [clients[0], clients[1]],
      [clients[2], clients[3]],
    ]) {
      const created = requireSuccess(
        await creator.rpc('create_couple_invitation'),
      )
      expect(created).toHaveLength(1)
      expect(
        requireSuccess(
          await recipient.rpc('accept_couple_invitation', {
            invitation_token: created[0].invitation_token,
          }),
        ),
      ).toBe('accepted')
      expect(
        requireSuccess(await recipient.from('couples').select('id')),
      ).toHaveLength(0)
      const replayedConfirmations = await Promise.all([
        creator.rpc('confirm_couple_invitation', {
          invitation_id: created[0].invitation_id,
        }),
        creator.rpc('confirm_couple_invitation', {
          invitation_id: created[0].invitation_id,
        }),
      ])
      expect(
        replayedConfirmations.filter((result) => !result.error),
      ).toHaveLength(1)
      expect(
        replayedConfirmations.find((result) => result.error)?.error?.code,
      ).not.toBe('40P01')
    }

    for (let index = 0; index < clients.length; index++) {
      const state = await loadCoupleState(clients[index], users[index])
      expect(state.couple).not.toBeNull()
      expect(state.couple?.partner_user_id).toBe(users[index ^ 1])
    }
    const coupleA = requireSuccess(
      await clients[0].from('couples').select('id'),
    )
    const coupleB = requireSuccess(
      await clients[2].from('couples').select('id'),
    )
    expect(coupleA).toHaveLength(1)
    expect(coupleB).toHaveLength(1)
    expect(coupleA[0].id).not.toBe(coupleB[0].id)
    expect(
      requireSuccess(
        await clients[0].from('couples').select('id').eq('id', coupleB[0].id),
      ),
    ).toHaveLength(0)
    expect(
      requireSuccess(
        await clients[2]
          .from('profiles')
          .select('user_id')
          .eq('user_id', users[0]),
      ),
    ).toHaveLength(0)

    const modeProposal = requireSuccess(
      await clients[0].rpc('propose_couple_modes', {
        new_modes: ['mission'],
        new_permission_lead: null,
        new_custom_mode_name: null,
      }),
    )
    // Real PostgREST rows: no designated permission lead returns SQL NULL.
    // A valid proposal must not prevent either partner from loading the app.
    for (let index = 0; index < 2; index++) {
      const raw = requireSuccess(await clients[index].rpc('my_mode_proposals'))
      const row = raw.find((item: { id: string }) => item.id === modeProposal)
      expect(row).toBeDefined()
      expect(row.permission_lead_is_me).toBeNull()
      const state = await loadCoupleState(clients[index], users[index])
      expect(state.couple?.partner_user_id).toBe(users[index ^ 1])
      expect(state.modes.find(item => item.id === modeProposal)).toMatchObject({
        state: 'pending', permission_lead_is_me: false, proposed_by_me: index === 0,
      })
    }
    const other = await loadCoupleState(clients[2], users[2])
    expect(other.modes.some(item => item.id === modeProposal)).toBe(false)
    requireSuccess(
      await clients[1].rpc('decide_couple_modes', {
        proposal_id: modeProposal,
        approve: true,
      }),
    )
    for (let index = 0; index < 2; index++) {
      const state = await loadCoupleState(clients[index], users[index])
      expect(state.couple?.active_modes).toContain('mission')
      expect(state.modes.find(item => item.id === modeProposal)).toMatchObject({
        state: 'accepted', permission_lead_is_me: false,
      })
    }
    const leadProposal = requireSuccess(await clients[2].rpc('propose_couple_modes', {
      new_modes: ['princess'], new_permission_lead: users[2], new_custom_mode_name: null,
    }))
    for (let index = 2; index < 4; index++) {
      const state = await loadCoupleState(clients[index], users[index])
      expect(state.modes.find(item => item.id === leadProposal)).toMatchObject({
        state: 'pending', permission_lead_is_me: index === 2,
      })
    }
    requireSuccess(await clients[2].rpc('cancel_couple_mode_proposal', { proposal_id: leadProposal }))
    const today = new Date().toISOString().slice(0, 10)
    const due = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
    missionId = requireSuccess(
      await clients[0].rpc('create_mission_task', {
        p_assigned_user: users[1],
        p_title: 'Concurrency reward fixture',
        p_description: '',
        p_category: 'one_time',
        p_difficulty: 'normal',
        p_custom_difficulty: null,
        p_priority: 'normal',
        p_starts_on: today,
        p_due_on: due,
        p_base_reward: 100,
        p_bonus_reward: 0,
        p_completion_requirements: '',
        p_checklist: [],
        p_rating_criteria: [{ key: 'quality', label: 'Quality', weight: 100 }],
      }),
    )
    const taskAction = (client: SupabaseClient, action: string, payload = {}) =>
      client.rpc('transition_mission_task', {
        p_task_id: missionId,
        p_action: action,
        p_payload: payload,
      })
    requireSuccess(await taskAction(clients[0], 'publish'))
    requireSuccess(await taskAction(clients[1], 'accept'))
    requireSuccess(await taskAction(clients[1], 'start'))
    requireSuccess(await taskAction(clients[1], 'submit', { notes: 'Done' }))
    requireSuccess(
      await taskAction(clients[0], 'review', {
        decision: 'approve',
        scores: { quality: 100 },
        bonus_awarded: 0,
      }),
    )
    requireSuccess(await taskAction(clients[0], 'complete'))
    const concurrentTransfers = await Promise.all([
      clients[1].rpc('contribute_to_shared_wallet', {
        p_amount: 60,
        p_message: null,
        p_idempotency_key: randomUUID(),
      }),
      clients[1].rpc('contribute_to_shared_wallet', {
        p_amount: 60,
        p_message: null,
        p_idempotency_key: randomUUID(),
      }),
    ])
    expect(concurrentTransfers.filter((result) => !result.error)).toHaveLength(1)
    expect(
      concurrentTransfers.find((result) => result.error)?.error?.message,
    ).toContain('insufficient funds')
    const walletOverview = requireSuccess(
      await clients[1].rpc('get_wallet_overview'),
    )
    expect(
      walletOverview.find((wallet) => wallet.wallet_type === 'personal')
        ?.available_balance,
    ).toBe(40)
    expect(
      walletOverview.find((wallet) => wallet.wallet_type === 'shared')
        ?.available_balance,
    ).toBe(60)
    expect(
      requireSuccess(
        await clients[1]
          .from('wallet_transactions')
          .select('id')
          .eq('transaction_type', 'shared_contribution_out'),
      ),
    ).toHaveLength(1)

    const crossCoupleWallet = requireSuccess(
      await clients[0]
        .from('wallet_transactions')
        .select('id')
        .eq('couple_id', coupleB[0].id),
    )
    expect(crossCoupleWallet).toHaveLength(0)

    const rewardId = requireSuccess(
      await clients[0].rpc('create_couple_reward', {
        p_template_id: null,
        p_name: 'Concurrent dinner invitation',
        p_description: 'A mutually agreed dinner plan.',
        p_category: 'custom_rewards',
        p_icon: 'meal',
        p_price_lc: 60,
        p_stock_quantity: 1,
        p_unlimited_stock: false,
        p_rarity: 'common',
        p_starts_on: null,
        p_expires_on: null,
        p_redemption_instructions: 'Plan the meal together.',
        p_fulfillment_requirements: 'Respect dietary preferences.',
        p_requires_consent: true,
        p_consent_requirements: 'Either partner may decline or reschedule.',
        p_responsible_user_id: users[0],
      }),
    )
    requireSuccess(
      await clients[0].rpc('set_couple_reward_enabled', {
        p_reward_id: rewardId,
        p_enabled: true,
      }),
    )
    const userOneWallet = await admin
      .from('wallets')
      .update({ available_balance: 100 })
      .eq('couple_id', coupleA[0].id)
      .eq('owner_user_id', users[1])
      .select('id')
    if (userOneWallet.error) throw userOneWallet.error
    const concurrentRedemptions = await Promise.all([
      clients[1].rpc('redeem_couple_reward', {
        p_reward_id: rewardId,
        p_idempotency_key: randomUUID(),
      }),
      clients[1].rpc('redeem_couple_reward', {
        p_reward_id: rewardId,
        p_idempotency_key: randomUUID(),
      }),
    ])
    expect(
      concurrentRedemptions.filter((result) => !result.error),
    ).toHaveLength(1)
    expect(
      concurrentRedemptions.find((result) => result.error)?.error?.code,
    ).not.toBe('40P01')
    const rewardWallet = requireSuccess(
      await clients[1].rpc('get_wallet_overview'),
    ).find((wallet) => wallet.wallet_type === 'personal')
    expect(rewardWallet?.available_balance).toBe(40)
    expect(rewardWallet?.reserved_balance).toBe(60)
    const { error: missionDeleteError } = await admin
      .from('mission_tasks')
      .delete()
      .eq('id', missionId)
    if (missionDeleteError) throw missionDeleteError
    missionId = null

    requireSuccess(await clients[1].rpc('unbind_couple'))
    expect(
      requireSuccess(await clients[0].from('couples').select('id')),
    ).toHaveLength(0)
    expect(
      requireSuccess(await clients[1].from('couples').select('id')),
    ).toHaveLength(0)
    expect(
      requireSuccess(
        await clients[0].from('wallet_transactions').select('id'),
      ),
    ).toHaveLength(0)
    expect(
      requireSuccess(await clients[0].rpc('get_wallet_overview')),
    ).toHaveLength(0)
    expect(
      requireSuccess(await clients[2].from('couples').select('id')),
    ).toHaveLength(1)

    requireSuccess(await clients[2].rpc('unbind_couple'))
    const first = requireSuccess(
      await clients[0].rpc('create_couple_invitation'),
    )[0]
    const second = requireSuccess(
      await clients[2].rpc('create_couple_invitation'),
    )[0]
    expect(
      requireSuccess(
        await clients[1].rpc('accept_couple_invitation', {
          invitation_token: first.invitation_token,
        }),
      ),
    ).toBe('accepted')
    expect(
      requireSuccess(
        await clients[1].rpc('accept_couple_invitation', {
          invitation_token: second.invitation_token,
        }),
      ),
    ).toBe('accepted')

    const results = await Promise.all([
      clients[0].rpc('confirm_couple_invitation', {
        invitation_id: first.invitation_id,
      }),
      clients[2].rpc('confirm_couple_invitation', {
        invitation_id: second.invitation_id,
      }),
    ])
    expect(results.filter((result) => !result.error)).toHaveLength(1)
    expect(results.find((result) => result.error)?.error?.code).not.toBe(
      '40P01',
    )
    const recipientCouples = requireSuccess(
      await clients[1].from('couples').select('id'),
    )
    const firstCouples = requireSuccess(
      await clients[0].from('couples').select('id'),
    )
    const secondCouples = requireSuccess(
      await clients[2].from('couples').select('id'),
    )
    expect(recipientCouples).toHaveLength(1)
    expect(firstCouples.length + secondCouples.length).toBe(1)
    expect([...firstCouples, ...secondCouples][0].id).toBe(
      recipientCouples[0].id,
    )
  } catch (error) {
    errors.push(error)
  } finally {
    for (const client of clients) {
      const { error } = await client.auth.signOut()
      if (error) errors.push(error)
    }
    if (missionId) {
      const { error } = await admin
        .from('mission_tasks')
        .delete()
        .eq('id', missionId)
      if (error) errors.push(error)
    }
    for (const id of users) {
      const { error } = await admin.auth.admin.deleteUser(id)
      if (error) errors.push(error)
    }
    for (const email of allowedEmails) {
      const { error } = await admin.rpc('manage_beta_signup_allowlist', {
        candidate_email: email,
        allow_signup: false,
      })
      if (error) errors.push(error)
    }
  }
  if (errors.length > 0)
    throw new AggregateError(errors, 'Local integration failed')
})
