import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const ratingCriterionSchema = z.object({
  key: z.string(),
  label: z.string(),
  weight: z.number(),
})

const taskSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  created_by: z.string().uuid(),
  assigned_to: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  difficulty: z.string(),
  custom_difficulty: z.string().nullable(),
  priority: z.string(),
  starts_on: z.string(),
  due_on: z.string(),
  base_reward: z.number(),
  bonus_reward: z.number(),
  completion_requirements: z.string(),
  rating_criteria: z.array(ratingCriterionSchema),
  status: z.string(),
  resume_status: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
})

const checklistSchema = z.object({
  id: z.string().uuid(),
  task_id: z.string().uuid(),
  label: z.string(),
  position: z.number(),
  is_complete: z.boolean(),
  completed_by: z.string().uuid().nullable(),
  completed_at: z.string().nullable(),
})

const submissionSchema = z.object({
  id: z.string().uuid(),
  task_id: z.string().uuid(),
  submitted_by: z.string().uuid(),
  submission_number: z.number(),
  notes: z.string(),
  explanation: z.string().nullable(),
  created_at: z.string(),
})

const reviewSchema = z.object({
  id: z.string().uuid(),
  task_id: z.string().uuid(),
  submission_id: z.string().uuid(),
  reviewer_id: z.string().uuid(),
  decision: z.enum(['approve', 'request_revision']),
  feedback: z.string().nullable(),
  scores: z.record(z.string(), z.number()).nullable(),
  overall_score: z.number().nullable(),
  grade: z.string().nullable(),
  bonus_awarded: z.number(),
  created_at: z.string(),
})

const extensionSchema = z.object({
  id: z.string().uuid(),
  task_id: z.string().uuid(),
  requested_by: z.string().uuid(),
  previous_status: z.string(),
  proposed_due_on: z.string(),
  reason: z.string(),
  status: z.string(),
  created_at: z.string(),
  decided_at: z.string().nullable(),
})

const disputeSchema = z.object({
  id: z.string().uuid(),
  task_id: z.string().uuid(),
  opened_by: z.string().uuid(),
  reason: z.string(),
  state: z.string(),
  resolution: z.string().nullable(),
  created_at: z.string(),
  resolved_at: z.string().nullable(),
})

const historySchema = z.object({
  id: z.number(),
  task_id: z.string().uuid(),
  actor_id: z.string().uuid(),
  action: z.string(),
  from_status: z.string().nullable(),
  to_status: z.string(),
  details: z.record(z.string(), z.unknown()),
  created_at: z.string(),
})

const templateSchema = z.object({
  id: z.string(),
  category: z.string(),
  difficulty: z.string(),
  base_reward: z.number(),
})

export type MissionTask = z.infer<typeof taskSchema>
export type MissionChecklistItem = z.infer<typeof checklistSchema>
export type MissionSubmission = z.infer<typeof submissionSchema>
export type MissionReview = z.infer<typeof reviewSchema>
export type MissionExtension = z.infer<typeof extensionSchema>
export type MissionDispute = z.infer<typeof disputeSchema>
export type MissionHistory = z.infer<typeof historySchema>
export type MissionTemplate = z.infer<typeof templateSchema>

export type MissionWorkspace = {
  tasks: MissionTask[]
  checklist: MissionChecklistItem[]
  submissions: MissionSubmission[]
  reviews: MissionReview[]
  extensions: MissionExtension[]
  disputes: MissionDispute[]
  history: MissionHistory[]
  templates: MissionTemplate[]
}

export type NewMission = {
  assignedUserId: string
  title: string
  description: string
  category: string
  difficulty: string
  customDifficulty: string | null
  priority: string
  startsOn: string
  dueOn: string
  baseReward: number
  bonusReward: number
  completionRequirements: string
  checklist: string[]
}

export type MissionAction =
  | 'publish'
  | 'accept'
  | 'decline'
  | 'start'
  | 'submit'
  | 'resubmit'
  | 'review'
  | 'complete'
  | 'cancel'
  | 'pause'
  | 'resume'
  | 'request_extension'
  | 'approve_extension'
  | 'reject_extension'
  | 'cancel_extension'
  | 'dispute'
  | 'resolve_dispute'

export async function loadMissionWorkspace(
  client: SupabaseClient,
  coupleId: string,
): Promise<MissionWorkspace> {
  const [
    tasks,
    checklist,
    submissions,
    reviews,
    extensions,
    disputes,
    history,
    templates,
  ] = await Promise.all([
    client
      .from('mission_tasks')
      .select('*')
      .eq('couple_id', coupleId)
      .order('due_on')
      .returns<unknown[]>(),
    client
      .from('mission_checklist_items')
      .select('*')
      .eq('couple_id', coupleId)
      .order('position')
      .returns<unknown[]>(),
    client
      .from('mission_task_submissions')
      .select('*')
      .eq('couple_id', coupleId)
      .order('submission_number')
      .returns<unknown[]>(),
    client
      .from('mission_task_reviews')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at')
      .returns<unknown[]>(),
    client
      .from('mission_task_extensions')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at')
      .returns<unknown[]>(),
    client
      .from('mission_task_disputes')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at')
      .returns<unknown[]>(),
    client
      .from('mission_task_history')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false })
      .returns<unknown[]>(),
    client
      .from('mission_templates')
      .select('id,category,difficulty,base_reward')
      .eq('enabled', true)
      .order('id')
      .returns<unknown[]>(),
  ])

  for (const result of [
    tasks,
    checklist,
    submissions,
    reviews,
    extensions,
    disputes,
    history,
    templates,
  ]) {
    if (result.error) throw result.error
  }

  return {
    tasks: z.array(taskSchema).parse(tasks.data),
    checklist: z.array(checklistSchema).parse(checklist.data),
    submissions: z.array(submissionSchema).parse(submissions.data),
    reviews: z.array(reviewSchema).parse(reviews.data),
    extensions: z.array(extensionSchema).parse(extensions.data),
    disputes: z.array(disputeSchema).parse(disputes.data),
    history: z.array(historySchema).parse(history.data),
    templates: z.array(templateSchema).parse(templates.data),
  }
}

export async function createMission(
  client: SupabaseClient,
  mission: NewMission,
) {
  const { data, error } = await client.rpc('create_mission_task', {
    p_assigned_user: mission.assignedUserId,
    p_title: mission.title,
    p_description: mission.description,
    p_category: mission.category,
    p_difficulty: mission.difficulty,
    p_custom_difficulty: mission.customDifficulty,
    p_priority: mission.priority,
    p_starts_on: mission.startsOn,
    p_due_on: mission.dueOn,
    p_base_reward: mission.baseReward,
    p_bonus_reward: mission.bonusReward,
    p_completion_requirements: mission.completionRequirements,
    p_checklist: mission.checklist,
    p_rating_criteria: [
      { key: 'quality', label: 'Quality', weight: 60 },
      { key: 'effort', label: 'Effort', weight: 40 },
    ],
  })
  if (error) throw error
  return z.string().uuid().parse(data)
}

export async function transitionMission(
  client: SupabaseClient,
  taskId: string,
  action: MissionAction,
  payload: Record<string, unknown> = {},
) {
  const { error } = await client.rpc('transition_mission_task', {
    p_task_id: taskId,
    p_action: action,
    p_payload: payload,
  })
  if (error) throw error
}

export async function setMissionChecklistItem(
  client: SupabaseClient,
  taskId: string,
  itemId: string,
  complete: boolean,
) {
  const { error } = await client.rpc('set_mission_checklist_item', {
    p_task_id: taskId,
    p_item_id: itemId,
    p_complete: complete,
  })
  if (error) throw error
}

export async function expireOverdueMissions(client: SupabaseClient) {
  const { error } = await client.rpc('expire_overdue_mission_tasks')
  if (error) throw error
}
