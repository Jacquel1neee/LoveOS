import { describe, expect, it, vi } from 'vitest'
import {
  cloudflareModel,
  createCloudflareProvider,
} from '../../../workers/ai/cloudflare'

const result = {
  neutral_summary: 'A scheduling misunderstanding.',
  partner_a_perspective: '',
  partner_b_perspective: '',
  possible_misunderstandings: [],
  partner_a_needs: [],
  partner_b_needs: [],
  shared_needs: [],
  communication_suggestions: [],
  conversation_starters: [],
  suggested_apology: '',
  repair_tasks: [],
  shared_improvement_plan: [],
  follow_up_questions: [],
  safety_concerns: [],
  limitations: [],
}

describe('Cloudflare AI provider adapter', () => {
  it('uses the binding and validates structured results', async () => {
    const run = vi.fn().mockResolvedValue({ response: JSON.stringify(result) })
    const provider = createCloudflareProvider({ run })
    expect(await provider.analyze({ shared: 'synthetic' })).toEqual(result)
    expect(run).toHaveBeenCalledWith(
      cloudflareModel,
      expect.objectContaining({ stream: false, max_tokens: 2048 }),
    )
  })

  it('rejects malformed or oversized data without returning a result', async () => {
    const run = vi.fn().mockResolvedValue({ response: '{"neutral_summary":42}' })
    const provider = createCloudflareProvider({ run })
    await expect(provider.analyze({ shared: 'synthetic' })).rejects.toThrow(
      'Invalid AI response schema',
    )
    await expect(provider.analyze('x'.repeat(16_384))).rejects.toThrow(
      'Invalid AI input size',
    )
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('times out when the binding does not return', async () => {
    vi.useFakeTimers()
    try {
      const provider = createCloudflareProvider({
        run: () => new Promise(() => {}),
      })
      const pending = expect(provider.analyze({ shared: 'synthetic' })).rejects.toThrow(
        'AI provider timed out',
      )
      await vi.advanceTimersByTimeAsync(60_000)
      await pending
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not expose provider errors that might contain private content', async () => {
    const provider = createCloudflareProvider({
      run: () => Promise.reject(new Error('synthetic private content')),
    })
    await expect(provider.analyze({ shared: 'synthetic' })).rejects.toThrow(
      'AI provider unavailable',
    )
  })
})
