import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const invitationSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(['creator', 'recipient']),
  state: z.enum(['pending', 'accepted', 'expired']),
  partner_name: z.string().nullable(),
  expires_at: z.string(),
})

const coupleSchema = z.object({
  id: z.string().uuid(),
  partner_name: z.string().nullable(),
  created_at: z.string(),
})
const coupleRecordSchema = z.object({
  id: z.string().uuid(),
  first_user: z.string().uuid(),
  second_user: z.string().uuid(),
  couple_name: z.string(),
  relationship_start_date: z.string().nullable(),
  anniversary_date: z.string().nullable(),
  shared_theme: z.enum(['rose', 'ocean', 'lavender', 'system']),
  active_modes: z.array(z.string()),
  permission_lead: z.string().uuid().nullable(),
  custom_mode_name: z.string().nullable(),
})
const settingsSchema = z.object({
  couple_id: z.string().uuid(),
  couple_name: z.string(),
  relationship_start_date: z.string().nullable(),
  anniversary_date: z.string().nullable(),
  shared_theme: z.enum(['rose', 'ocean', 'lavender', 'system']),
  nickname_for_partner: z.string().nullable(),
  role_label: z.string().nullable(),
})
const proposalSchema = z.object({
  id: z.string().uuid(),
  proposed_by_me: z.boolean(),
  proposer_name: z.string().nullable(),
  modes: z.array(z.string()),
  // SQL equality returns null when a proposal has no designated lead.
  // Normalize only explicit null; missing fields and other invalid types still fail.
  permission_lead_is_me: z.boolean().nullable().transform(value => value === true),
  custom_mode_name: z.string().nullable(),
  state: z.enum([
    'pending',
    'accepted',
    'rejected',
    'cancelled',
    'expired',
    'superseded',
  ]),
  expires_at: z.string(),
})
const gameStateSchema = z.object({
  my_paused: z.boolean(),
  partner_paused: z.boolean(),
  game_paused: z.boolean(),
  pause_reason: z.string().nullable(),
  pending_resume_id: z.string().uuid().nullable(),
  resume_proposed_by_me: z.boolean().nullable(),
  resume_expires_at: z.string().nullable(),
})
const resumeProposalSchema = z.object({
  id: z.string().uuid(),
  proposed_by_me: z.boolean(),
  state: z.enum(['pending', 'accepted', 'rejected', 'cancelled', 'expired']),
  expires_at: z.string(),
})
const eventSchema = z.object({
  event_type: z.string(),
  actor_name: z.string(),
  created_at: z.string(),
})
const blockSchema = z.object({
  blocked_id: z.string().uuid(),
  display_name: z.string(),
  created_at: z.string(),
})
const formerPartnerSchema = z.object({
  partner_id: z.string().uuid(),
  display_name: z.string(),
  ended_at: z.string(),
})

const previewSchema = z.object({
  status: z.enum([
    'valid',
    'invalid',
    'expired',
    'rate_limited',
    'profile_required',
    'already_bound',
  ]),
  creator_name: z.string().nullable(),
  expires_at: z.string().nullable(),
})
export type Preview = z.infer<typeof previewSchema>

// Safe diagnostic identifiers only: never include response bodies, user IDs, or tokens.
function stateError(stage: string, error: { code?: string; message?: string }): never {
  const code = error.message === 'verified account required' ? 'VERIFIED_ACCOUNT' :
    typeof error.code === 'string' && /^[A-Z0-9_]{1,20}$/.test(error.code) ? error.code : 'REQUEST_FAILED'
  throw new Error(`LOVEOS_DATA:${stage}:${code}`)
}
function parseState<T>(schema: z.ZodType<T>, value: unknown, stage: string): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new Error(`LOVEOS_DATA:${stage}:SCHEMA`)
  return parsed.data
}

export async function loadCoupleState(client: SupabaseClient, userId: string) {
  const [profile, invitations, couple, blocks, formerPartners] =
    await Promise.all([
      client
        .from('profiles')
        .select('display_name')
        .eq('user_id', userId)
        .returns<{ display_name: string }[]>()
        .maybeSingle(),
      client.rpc('my_couple_invitations'),
      client.rpc('my_couple'),
      client.rpc('my_partner_blocks'),
      client.rpc('my_former_partners'),
    ])
  if (profile.error) stateError('profiles', profile.error)
  if (invitations.error) stateError('my_couple_invitations', invitations.error)
  if (couple.error) stateError('my_couple', couple.error)
  if (blocks.error) stateError('my_partner_blocks', blocks.error)
  if (formerPartners.error) stateError('my_former_partners', formerPartners.error)
  const partnerBlocks = parseState(z.array(blockSchema), blocks.data, 'my_partner_blocks')
  const previousPartners = parseState(z.array(formerPartnerSchema), formerPartners.data, 'my_former_partners')
  const currentCouple =
    parseState(z.array(coupleSchema).max(1), couple.data, 'my_couple')[0] ?? null
  if (!currentCouple) {
    return {
      displayName: profile.data?.display_name,
      blocks: partnerBlocks,
      formerPartners: previousPartners,
      invitations: parseState(z.array(invitationSchema), invitations.data, 'my_couple_invitations'),
      couple: null,
      settings: null,
      modes: [],
      game: null,
      resumes: [],
      activity: [],
    }
  }
  const [settings, coupleRow, proposals, game, resumes, activity] =
    await Promise.all([
      client.rpc('get_couple_settings'),
      client
        .from('couples')
        .select(
          'id,first_user,second_user,couple_name,relationship_start_date,anniversary_date,shared_theme,active_modes,permission_lead,custom_mode_name',
        )
        .eq('id', currentCouple.id)
        .returns<z.infer<typeof coupleRecordSchema>[]>(),
      client.rpc('my_mode_proposals'),
      client.rpc('my_couple_game_state'),
      client.rpc('my_couple_resume_proposals'),
      client.rpc('my_couple_activity'),
    ])
  for (const [stage, result] of [
    ['get_couple_settings', settings],
    ['couples', coupleRow],
    ['my_mode_proposals', proposals],
    ['my_couple_game_state', game],
    ['my_couple_resume_proposals', resumes],
    ['my_couple_activity', activity],
  ] as const) {
    if (result.error) stateError(stage, result.error)
  }
  const coupleData = parseState(z.array(coupleRecordSchema).max(1), coupleRow.data, 'couples')[0]
  if (!coupleData) throw new Error('LOVEOS_DATA:couples:ROW_UNAVAILABLE')
  return {
    displayName: profile.data?.display_name,
    blocks: partnerBlocks,
    formerPartners: previousPartners,
    invitations: parseState(z.array(invitationSchema), invitations.data, 'my_couple_invitations'),
    couple: {
      ...currentCouple,
      ...coupleData,
      partner_user_id:
        coupleData.first_user === userId
          ? coupleData.second_user
          : coupleData.first_user,
    },
    settings: parseState(z.array(settingsSchema).max(1), settings.data, 'get_couple_settings')[0] ?? null,
    modes: parseState(z.array(proposalSchema), proposals.data, 'my_mode_proposals'),
    game: parseState(z.array(gameStateSchema).max(1), game.data, 'my_couple_game_state')[0] ?? null,
    resumes: parseState(z.array(resumeProposalSchema), resumes.data, 'my_couple_resume_proposals'),
    activity: parseState(z.array(eventSchema), activity.data, 'my_couple_activity'),
  }
}

export type CoupleState = Awaited<ReturnType<typeof loadCoupleState>>
export type CoupleModeProposal = z.infer<typeof proposalSchema>
export type ResumeProposal = z.infer<typeof resumeProposalSchema>
export type CoupleSettings = z.infer<typeof settingsSchema>

export async function previewInvitation(client: SupabaseClient, token: string) {
  const { data, error } = await client.rpc('preview_couple_invitation', {
    invitation_token: token,
  })
  if (error) throw error
  return z.tuple([previewSchema]).parse(data)[0]
}

export async function createInvitation(client: SupabaseClient) {
  const { data, error } = await client.rpc('create_couple_invitation')
  if (error) throw error
  return z
    .tuple([
      z.object({
        invitation_id: z.string().uuid(),
        invitation_token: z.string().regex(/^(?:[0-9a-fA-F]{64}|[a-zA-Z0-9]{6})$/),
      }),
    ])
    .parse(data)[0]
}

export async function acceptInvitation(client: SupabaseClient, token: string) {
  const { data, error } = await client.rpc('accept_couple_invitation', {
    invitation_token: token,
  })
  if (error) throw error
  return z
    .enum(['accepted', 'invalid', 'rate_limited', 'already_bound'])
    .parse(data)
}

export async function invitationAction(
  client: SupabaseClient,
  action:
    | 'confirm_couple_invitation'
    | 'cancel_couple_invitation'
    | 'reject_couple_invitation',
  id: string,
) {
  const { error } = await client.rpc(action, { invitation_id: id })
  if (error) throw error
}

export async function unbindCouple(client: SupabaseClient) {
  const { error } = await client.rpc('unbind_couple')
  if (error) throw error
}

export async function blockPartner(client: SupabaseClient, partnerId: string) {
  const { error } = await client.rpc('block_current_partner', {
    expected_partner_id: partnerId,
  })
  if (error) throw error
}

export async function unblockPartner(
  client: SupabaseClient,
  partnerId: string,
) {
  const { error } = await client.rpc('unblock_partner', {
    partner_id: partnerId,
  })
  if (error) throw error
}

export type PartnerReportCategory =
  'harassment' | 'coercion' | 'privacy' | 'other'

export async function reportPartner(
  client: SupabaseClient,
  partnerId: string,
  category: PartnerReportCategory,
  details: string,
) {
  const { data, error } = await client.rpc('report_partner', {
    partner_id: partnerId,
    report_category: category,
    report_details: details,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function saveCoupleSettings(
  client: SupabaseClient,
  values: Omit<CoupleSettings, 'couple_id'>,
) {
  const { error } = await client.rpc('update_couple_settings', {
    new_couple_name: values.couple_name,
    new_relationship_start_date: values.relationship_start_date,
    new_anniversary_date: values.anniversary_date,
    new_shared_theme: values.shared_theme,
    new_nickname_for_partner: values.nickname_for_partner,
    new_role_label: values.role_label,
  })
  if (error) throw error
}

export async function proposeModes(
  client: SupabaseClient,
  modes: string[],
  permissionLead: string | null,
  customModeName: string | null,
) {
  const { data, error } = await client.rpc('propose_couple_modes', {
    new_modes: modes,
    new_permission_lead: permissionLead,
    new_custom_mode_name: customModeName,
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function decideMode(
  client: SupabaseClient,
  id: string,
  approve: boolean,
) {
  const { error } = await client.rpc('decide_couple_modes', {
    proposal_id: id,
    approve,
  })
  if (error) throw error
}

export async function cancelModeProposal(client: SupabaseClient, id: string) {
  const { error } = await client.rpc('cancel_couple_mode_proposal', {
    proposal_id: id,
  })
  if (error) throw error
}

export async function pauseGame(client: SupabaseClient, reason: string | null) {
  const { error } = await client.rpc('pause_couple_game', { reason })
  if (error) throw error
}

export async function proposeResume(client: SupabaseClient) {
  const { data, error } = await client.rpc('propose_couple_game_resume')
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function decideResume(
  client: SupabaseClient,
  id: string,
  approve: boolean,
) {
  const { error } = await client.rpc('decide_couple_game_resume', {
    proposal_id: id,
    approve,
  })
  if (error) throw error
}

export async function cancelResume(client: SupabaseClient, id: string) {
  const { error } = await client.rpc('cancel_couple_game_resume', {
    proposal_id: id,
  })
  if (error) throw error
}
