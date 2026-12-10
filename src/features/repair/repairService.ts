import type {SupabaseClient}from '@supabase/supabase-js'
import {z}from 'zod'
const sessionSchema=z.object({id:z.string().uuid(),couple_id:z.string().uuid(),initiator_user_id:z.string().uuid(),recipient_user_id:z.string().uuid(),topic:z.string(),message:z.string(),proposed_time:z.string(),issue_category:z.string(),state:z.enum(['pending','accepted','active','completed','need_more_time','declined','paused','withdrawn']),expires_at:z.string(),created_at:z.string(),updated_at:z.string()})
const perspectiveSchema=z.object({id:z.string().uuid(),session_id:z.string().uuid(),couple_id:z.string().uuid(),author_user_id:z.string().uuid(),what_happened:z.string(),feelings:z.string(),perspective:z.string(),needs:z.string(),hope_understood:z.string(),willing_to_change:z.string(),preferred_next_step:z.string(),shared:z.boolean(),withdrawn_at:z.string().nullable(),created_at:z.string(),updated_at:z.string()})
export type RepairSession=z.infer<typeof sessionSchema>
const programTemplateSchema=z.object({id:z.string(),name_i18n:z.record(z.string(),z.string()),description_i18n:z.record(z.string(),z.string()),goal_i18n:z.record(z.string(),z.string()),duration_days:z.number().int(),enabled:z.boolean(),sort_order:z.number().int()})
const programSchema=z.object({id:z.string().uuid(),session_id:z.string().uuid(),couple_id:z.string().uuid(),created_by:z.string().uuid(),template_id:z.string().nullable(),title:z.string(),description:z.string(),goal:z.string(),start_date:z.string(),duration_days:z.number().int(),state:z.enum(['proposed','active','paused','withdrawn','completed','declined']),progress_percent:z.number().int(),created_at:z.string(),updated_at:z.string()})
const activitySchema=z.object({id:z.string().uuid(),session_id:z.string().uuid(),program_id:z.string().uuid().nullable(),couple_id:z.string().uuid(),template_id:z.string().nullable(),created_by:z.string().uuid(),title:z.string(),description:z.string(),day_number:z.number().int(),duration_minutes:z.number().int(),reflection_prompt:z.string(),state:z.enum(['proposed','active','completed','declined','withdrawn','paused']),mission_task_id:z.string().uuid().nullable(),created_at:z.string(),updated_at:z.string()})
const activityApprovalSchema=z.object({activity_id:z.string().uuid(),couple_id:z.string().uuid(),approver_user_id:z.string().uuid(),decided_at:z.string()})
export type RepairProgramTemplate=z.infer<typeof programTemplateSchema>
export type RepairProgram=z.infer<typeof programSchema>
export type RepairActivity=z.infer<typeof activitySchema>
export async function loadRepairSessions(client:SupabaseClient,coupleId:string){const[sessionData,perspectiveData]=await Promise.all([client.from('repair_sessions').select('*').eq('couple_id',coupleId).order('created_at',{ascending:false}),client.from('repair_perspectives').select('*').eq('couple_id',coupleId).order('created_at',{ascending:false})]);if(sessionData.error)throw sessionData.error;if(perspectiveData.error)throw perspectiveData.error;return{sessions:z.array(sessionSchema).parse(sessionData.data),perspectives:z.array(perspectiveSchema).parse(perspectiveData.data)}}
export async function createRepairSession(client:SupabaseClient,topic:string,message:string,time:string,issueCategory='custom'){const{data,error}=await client.rpc('create_repair_session',{p_topic:topic,p_message:message,p_proposed_time:time,p_issue_category:issueCategory});if(error)throw error;return z.string().uuid().parse(data)}
export async function decideRepairSession(client:SupabaseClient,sessionId:string,decision:string){const{error}=await client.rpc('decide_repair_session',{p_session_id:sessionId,p_decision:decision});if(error)throw error}
export async function saveRepairPerspective(client:SupabaseClient,sessionId:string,fields:{what:string;feelings:string;perspective:string;needs:string;hope:string;willing:string;next:string;shared:boolean}){const{error}=await client.rpc('save_repair_perspective',{p_session_id:sessionId,p_what:fields.what,p_feelings:fields.feelings,p_perspective:fields.perspective,p_needs:fields.needs,p_hope:fields.hope,p_willing:fields.willing,p_next:fields.next,p_shared:fields.shared});if(error)throw error}
export async function completeRepairSession(client:SupabaseClient,sessionId:string){const{error}=await client.rpc('complete_repair_session',{p_session_id:sessionId});if(error)throw error}

export async function loadRepairPrograms(client:SupabaseClient,coupleId:string){
 const [templates,programs,activities,approvals]=await Promise.all([
  client.from('repair_program_templates').select('*').eq('enabled',true).order('sort_order'),
  client.from('repair_program_instances').select('*').eq('couple_id',coupleId).order('created_at',{ascending:false}),
  client.from('repair_activities').select('*').eq('couple_id',coupleId).order('day_number'),
  client.from('repair_activity_approvals').select('*').eq('couple_id',coupleId),
 ])
 if(templates.error)throw templates.error
 if(programs.error)throw programs.error
 if(activities.error)throw activities.error
 if(approvals.error)throw approvals.error
 return{
  templates:z.array(programTemplateSchema).parse(templates.data),
  programs:z.array(programSchema).parse(programs.data),
  activities:z.array(activitySchema).parse(activities.data),
  approvals:z.array(activityApprovalSchema).parse(approvals.data),
 }
}

export async function createRepairProgram(client:SupabaseClient,sessionId:string,templateId:string,title:string,description:string,goal:string,startDate:string,durationDays:number){
 const{data,error}=await client.rpc('create_repair_program',{p_session_id:sessionId,p_template_id:templateId||null,p_title:title,p_description:description,p_goal:goal,p_start_date:startDate,p_duration_days:durationDays})
 if(error)throw error
 return z.string().uuid().parse(data)
}
export async function approveRepairProgram(client:SupabaseClient,programId:string,decline=false){const{error}=await client.rpc('approve_repair_program',{p_program_id:programId,p_decline:decline});if(error)throw error}
export async function createRepairActivity(client:SupabaseClient,sessionId:string,programId:string,templateId:string,title:string,description:string,dayNumber:number,durationMinutes:number,reflectionPrompt:string){
 const{data,error}=await client.rpc('create_repair_activity',{p_session_id:sessionId,p_program_id:programId,p_template_id:templateId||null,p_title:title,p_description:description,p_day_number:dayNumber,p_duration_minutes:durationMinutes,p_reflection_prompt:reflectionPrompt})
 if(error)throw error
 return z.string().uuid().parse(data)
}
export async function approveRepairActivity(client:SupabaseClient,activityId:string){const{error}=await client.rpc('approve_repair_activity',{p_activity_id:activityId});if(error)throw error}
export async function createRepairActivityMission(client:SupabaseClient,activityId:string){const{data,error}=await client.rpc('create_repair_activity_mission',{p_activity_id:activityId});if(error)throw error;return z.string().uuid().parse(data)}
export async function updateRepairActivityState(client:SupabaseClient,activityId:string,state:string){const{error}=await client.rpc('update_repair_activity_state',{p_activity_id:activityId,p_state:state});if(error)throw error}
export async function withdrawRepairPerspective(client:SupabaseClient,sessionId:string){const{error}=await client.rpc('withdraw_repair_perspective',{p_session_id:sessionId});if(error)throw error}
export async function deleteRepairPerspective(client:SupabaseClient,sessionId:string){const{error}=await client.rpc('delete_repair_perspective',{p_session_id:sessionId});if(error)throw error}
