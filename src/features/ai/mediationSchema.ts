import { z } from 'zod'

export const repairTaskSchema = z.object({
  title: z.string().max(120),
  description: z.string().max(2000),
  suggested_duration_minutes: z.number().int().min(1).max(180),
  participant_type: z.enum(['both', 'initiator', 'recipient']),
  reason: z.string().max(1000),
})

export const mediationResultSchema = z.object({
  neutral_summary: z.string().max(3000),
  partner_a_perspective: z.string().max(3000),
  partner_b_perspective: z.string().max(3000),
  possible_misunderstandings: z.array(z.string().max(500)).max(20),
  partner_a_needs: z.array(z.string().max(500)).max(20),
  partner_b_needs: z.array(z.string().max(500)).max(20),
  shared_needs: z.array(z.string().max(500)).max(20),
  communication_suggestions: z.array(z.string().max(1000)).max(30),
  conversation_starters: z.array(z.string().max(1000)).max(30),
  suggested_apology: z.string().max(3000),
  repair_tasks: z.array(repairTaskSchema).max(20),
  shared_improvement_plan: z.array(z.string().max(1000)).max(30),
  follow_up_questions: z.array(z.string().max(500)).max(20),
  safety_concerns: z.array(z.string().max(1000)).max(20),
  limitations: z.array(z.string().max(1000)).max(20),
})

export type MediationResult = z.infer<typeof mediationResultSchema>
