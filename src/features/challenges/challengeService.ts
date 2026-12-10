import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const templateSchema=z.object({id:z.string(),name_i18n:z.record(z.string(),z.string()),description_i18n:z.record(z.string(),z.string()),category:z.string(),difficulty:z.string(),estimated_duration:z.string(),enabled:z.boolean(),sort_order:z.number().int()})
const challengeSchema=z.object({id:z.string().uuid(),couple_id:z.string().uuid(),creator_user_id:z.string().uuid(),invited_user_id:z.string().uuid(),template_id:z.string().nullable(),name:z.string(),description:z.string(),category:z.string(),difficulty:z.string(),estimated_duration:z.string(),start_date:z.string().nullable(),deadline:z.string().nullable(),completion_requirements:z.string(),state:z.string(),accepted_at:z.string().nullable(),submitted_at:z.string().nullable(),reviewed_at:z.string().nullable(),completed_at:z.string().nullable(),submission_text:z.string(),review_text:z.string(),idempotency_key:z.string().uuid().nullable(),expires_at:z.string().nullable(),created_at:z.string(),updated_at:z.string()})

export type ChallengeTemplate=z.infer<typeof templateSchema>
export type PunishmentChallenge=z.infer<typeof challengeSchema>

export async function loadChallenges(client:SupabaseClient,coupleId:string){
 const [templates,challenges]=await Promise.all([
  client.from('punishment_templates').select('*').eq('enabled',true).order('sort_order'),
  client.from('punishment_challenges').select('*').eq('couple_id',coupleId).order('created_at',{ascending:false}),
 ])
 if(templates.error) throw templates.error
 if(challenges.error) throw challenges.error
 return {templates:z.array(templateSchema).parse(templates.data),challenges:z.array(challengeSchema).parse(challenges.data)}
}

export async function createPunishmentChallenge(client:SupabaseClient,fields:{templateId:string|null;name:string;description:string;category:string;difficulty:string;duration:string;startDate:string|null;deadline:string|null;requirements:string}) {
 const {data,error}=await client.rpc('create_punishment_challenge',{
  p_template_id:fields.templateId,p_name:fields.name,p_description:fields.description,
  p_category:fields.category,p_difficulty:fields.difficulty,p_duration:fields.duration,
  p_start_date:fields.startDate,p_deadline:fields.deadline,
  p_completion_requirements:fields.requirements,p_idempotency_key:crypto.randomUUID(),
 })
 if(error) throw error
 return z.string().uuid().parse(data)
}

async function challengeAction(client:SupabaseClient,name:'accept_punishment_challenge'|'decline_punishment_challenge'|'submit_punishment_challenge'|'complete_punishment_challenge'|'withdraw_punishment_challenge',id:string,text?:string){
 const args:Record<string,unknown>={p_challenge_id:id}
 if(name==='submit_punishment_challenge') args.p_text=text
 if(name==='complete_punishment_challenge') args.p_review=text
 const {error}=await client.rpc(name,args)
 if(error) throw error
}
export const acceptPunishment=(c:SupabaseClient,id:string)=>challengeAction(c,'accept_punishment_challenge',id)
export const declinePunishment=(c:SupabaseClient,id:string)=>challengeAction(c,'decline_punishment_challenge',id)
export const submitPunishment=(c:SupabaseClient,id:string,text:string)=>challengeAction(c,'submit_punishment_challenge',id,text)
export const completePunishment=(c:SupabaseClient,id:string,text:string)=>challengeAction(c,'complete_punishment_challenge',id,text)
export const withdrawPunishment=(c:SupabaseClient,id:string)=>challengeAction(c,'withdraw_punishment_challenge',id)
