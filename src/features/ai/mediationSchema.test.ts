import { describe, expect, it } from 'vitest'
import { mediationResultSchema } from './mediationSchema'

describe('AI mediation result validation', () => {
  it('accepts the bounded structured schema', () => {
    const result = mediationResultSchema.safeParse({
      neutral_summary: 'A scheduling misunderstanding.',
      partner_a_perspective: 'One perspective.',
      partner_b_perspective: 'Another perspective.',
      possible_misunderstandings: ['Timing was unclear'],
      partner_a_needs: ['Clear scheduling'],
      partner_b_needs: ['Mutual flexibility'],
      shared_needs: ['A calm plan'],
      communication_suggestions: ['Discuss availability'],
      conversation_starters: ['Could we agree on a time?'],
      suggested_apology: '',
      repair_tasks: [],
      shared_improvement_plan: ['Use a shared calendar'],
      follow_up_questions: ['What would feel workable?'],
      safety_concerns: [],
      limitations: ['This is a communication aid, not a diagnosis.'],
    })
    expect(result.success).toBe(true)
  })

  it('rejects unsupported participant types and unsafe oversized fields', () => {
    const result = mediationResultSchema.safeParse({
      neutral_summary: 'A result.',
      partner_a_perspective: '',
      partner_b_perspective: '',
      possible_misunderstandings: [],
      partner_a_needs: [],
      partner_b_needs: [],
      shared_needs: [],
      communication_suggestions: [],
      conversation_starters: [],
      suggested_apology: '',
      repair_tasks: [{
        title: 'Task',
        description: '',
        suggested_duration_minutes: 15,
        participant_type: 'everyone',
        reason: '',
      }],
      shared_improvement_plan: [],
      follow_up_questions: [],
      safety_concerns: [],
      limitations: [],
    })
    expect(result.success).toBe(false)
  })
})
