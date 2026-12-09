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

export async function loadCoupleState(client: SupabaseClient, userId: string) {
  const [profile, invitations, couple] = await Promise.all([
    client
      .from('profiles')
      .select('display_name')
      .eq('user_id', userId)
      .returns<{ display_name: string }[]>()
      .maybeSingle(),
    client.rpc('my_couple_invitations'),
    client.rpc('my_couple'),
  ])
  if (profile.error) throw profile.error
  if (invitations.error) throw invitations.error
  if (couple.error) throw couple.error
  return {
    displayName: profile.data?.display_name,
    invitations: z.array(invitationSchema).parse(invitations.data),
    couple: z.array(coupleSchema).max(1).parse(couple.data)[0] ?? null,
  }
}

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
        invitation_token: z.string().regex(/^[0-9a-f]{64}$/),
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
