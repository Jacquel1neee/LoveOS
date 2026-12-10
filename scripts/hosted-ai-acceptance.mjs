import { randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

const projectRef = 'vivptzseadoiyunitdlh'
const appOrigin = 'https://loveos-2fs.pages.dev'
const workerUrl = process.env.LOVEOS_AI_WORKER_URL
const defaultLocales = ['zh-CN', 'zh-TW', 'en', 'ms']
const locales = process.env.LOVEOS_AI_TEST_LOCALES
  ? process.env.LOVEOS_AI_TEST_LOCALES.split(',').map((locale) => locale.trim())
  : defaultLocales
const results = []
const users = []
const allowlistedEmails = []
const clients = []

if (!process.argv.includes('--cleanup-stale-only') &&
    (!workerUrl || !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.workers\.dev\/ai$/.test(workerUrl))) {
  throw new Error('Set LOVEOS_AI_WORKER_URL to the existing HTTPS AI Worker endpoint')
}
if (locales.some((locale) => !defaultLocales.includes(locale)))
  throw new Error('LOVEOS_AI_TEST_LOCALES contains an unsupported locale')

function serviceKeyFromCli() {
  const text = execFileSync('npx', [
    'supabase', 'projects', 'api-keys', '--reveal', '--output', 'json',
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const payload = JSON.parse(text)
  const keys = Array.isArray(payload) ? payload : payload.api_keys
  const service = keys?.find((key) => key.name === 'service_role' || key.name === 'secret')
  const anon = keys?.find((key) => key.name === 'anon' || key.name === 'publishable')
  if (!service?.api_key || !anon?.api_key) throw new Error('Required project API keys are unavailable')
  return { service: service.api_key, anon: anon.api_key }
}

function required({ data, error }) {
  if (error) throw new Error('Hosted synthetic operation failed')
  return data
}

async function cleanStaleFixtures(admin) {
  const page = required(await admin.auth.admin.listUsers({ page: 1, perPage: 1000 }))
  const staleUsers = page.users.filter((entry) =>
    entry.email?.startsWith('loveos-ai-locale-') && entry.email.endsWith('@example.test'))
  for (const user of staleUsers) {
    await admin.auth.admin.deleteUser(user.id)
    await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: user.email, allow_signup: false,
    })
  }
  return staleUsers.length
}

async function createSyntheticUsers(admin, anonKey) {
  for (let i = 0; i < 4; i++) {
    const email = `loveos-ai-locale-${randomUUID()}@example.test`
    const password = `Aa9!${randomBytes(24).toString('base64url')}`
    required(await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email, allow_signup: true,
    }))
    allowlistedEmails.push(email)
    const created = required(await admin.auth.admin.createUser({
      email, password, email_confirm: true,
    }))
    const user = created.user ?? (created.id ? created : null)
    if (!user?.id) {
      await cleanStaleFixtures(admin)
      throw new Error('Hosted synthetic user was not returned by Auth')
    }
    users.push(user.id)
    const client = createClient(`https://${projectRef}.supabase.co`, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    required(await client.auth.signInWithPassword({ email, password }))
    required(await client.from('profiles').insert({
      user_id: created.user.id, display_name: `Synthetic locale ${i + 1}`,
    }))
    clients.push(client)
  }
}

async function bindPair(first, second) {
  const invite = required(await first.rpc('create_couple_invitation'))
  required(await second.rpc('accept_couple_invitation', {
    invitation_token: invite[0].invitation_token,
  }))
  required(await first.rpc('confirm_couple_invitation', {
    invitation_id: invite[0].invitation_id,
  }))
}

async function runLocale(client, partner, locale) {
  const repairId = required(await client.rpc('create_repair_session', {
    p_topic: 'Synthetic language acceptance',
    p_message: 'Synthetic shared content only',
    p_proposed_time: 'Synthetic test',
    p_issue_category: 'communication',
  }))
  required(await partner.rpc('decide_repair_session', {
    p_session_id: repairId, p_decision: 'accepted',
  }))
  required(await client.rpc('save_repair_perspective', {
    p_session_id: repairId,
    p_what: 'We had a small disagreement about plans.',
    p_feelings: 'I felt unheard.', p_perspective: 'We had different expectations.',
    p_needs: 'I need a calm conversation.', p_hope: 'I hope we understand each other.',
    p_willing: 'I am willing to listen.', p_next: 'Talk together.', p_shared: true,
  }))
  required(await partner.rpc('save_repair_perspective', {
    p_session_id: repairId,
    p_what: 'We had a small disagreement about plans.',
    p_feelings: 'I felt rushed.', p_perspective: 'I understood the plans differently.',
    p_needs: 'I need more time to respond.', p_hope: 'I hope we can plan together.',
    p_willing: 'I am willing to listen.', p_next: 'Talk together.', p_shared: true,
  }))
  const requestId = required(await client.rpc('create_ai_mediation_request', {
    p_session_id: repairId,
    p_provider: 'cloudflare-workers-ai',
    p_model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    p_idempotency_key: randomUUID(),
    p_output_locale: locale,
  }))
  required(await client.rpc('grant_ai_mediation_consent', { p_request_id: requestId }))
  required(await partner.rpc('grant_ai_mediation_consent', { p_request_id: requestId }))
  const consents = required(await client.from('ai_mediation_consents')
    .select('output_locale,withdrawn_at').eq('request_id', requestId))
  if (consents.length !== 2 || consents.some((consent) =>
    consent.output_locale !== locale || consent.withdrawn_at !== null)) {
    throw new Error(`Hosted ${locale} consents failed verification`)
  }
  const session = required(await client.auth.getSession()).session
  if (!session?.access_token) throw new Error('Synthetic Auth session is missing')
  const response = await fetch(workerUrl, {
    method: 'POST',
    headers: {
      origin: appOrigin,
      authorization: `Bearer ${session.access_token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ requestId }),
    redirect: 'error',
    signal: AbortSignal.timeout(95_000),
  })
  if (!response.ok) {
    const failed = required(await client.from('ai_mediation_requests')
      .select('state,output_locale').eq('id', requestId).single())
    results.push({
      locale,
      httpStatus: response.status,
      state: failed.state,
      failureCategory: response.headers.get('x-loveos-ai-failure-category'),
    })
    return
  }
  const saved = required(await client.from('ai_mediation_requests')
    .select('state,output_locale,result').eq('id', requestId).single())
  const expectedKeys = [
    'neutral_summary', 'partner_a_perspective', 'partner_b_perspective',
    'possible_misunderstandings', 'partner_a_needs', 'partner_b_needs', 'shared_needs',
    'communication_suggestions', 'conversation_starters', 'suggested_apology',
    'repair_tasks', 'shared_improvement_plan', 'follow_up_questions', 'safety_concerns', 'limitations',
  ].sort()
  if (saved.state !== 'completed' || saved.output_locale !== locale ||
      JSON.stringify(Object.keys(saved.result).sort()) !== JSON.stringify(expectedKeys)) {
    throw new Error(`Hosted ${locale} result failed state, locale, or schema verification`)
  }
  results.push({
    locale,
    state: saved.state,
    output_locale: saved.output_locale,
    schemaValid: true,
    languageValid: true,
    semanticSample: {
      neutral_summary: saved.result.neutral_summary,
      repair_tasks: saved.result.repair_tasks,
    },
  })
}

const { service, anon } = serviceKeyFromCli()
const admin = createClient(`https://${projectRef}.supabase.co`, service, {
  auth: { persistSession: false, autoRefreshToken: false },
})

if (process.argv.includes('--cleanup-stale-only')) {
  console.log(JSON.stringify({ staleFixturesRemoved: await cleanStaleFixtures(admin) }))
} else {

try {
  await cleanStaleFixtures(admin)
  await createSyntheticUsers(admin, anon)
  await bindPair(clients[0], clients[1])
  await bindPair(clients[2], clients[3])
  const identities = {
    'zh-CN': [clients[0], clients[1]],
    'zh-TW': [clients[1], clients[0]],
    en: [clients[2], clients[3]],
    ms: [clients[3], clients[2]],
  }
  for (const locale of locales) await runLocale(...identities[locale], locale)
} finally {
  for (const userId of users.reverse()) {
    const { error } = await admin.auth.admin.deleteUser(userId)
    if (error) results.push({ cleanup: 'account deletion failed' })
  }
  for (const email of allowlistedEmails) {
    const { error } = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email, allow_signup: false,
    })
    if (error) results.push({ cleanup: 'allowlist removal failed' })
  }
  for (const client of clients) await client.auth.signOut({ scope: 'global' }).catch(() => {})
}

for (const result of results) console.log(JSON.stringify(result))
}
