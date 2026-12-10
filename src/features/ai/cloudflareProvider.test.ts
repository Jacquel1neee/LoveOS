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
      expect.objectContaining({ stream: false, max_tokens: 1024 }),
    )
    const [, input] = run.mock.calls[0]
    expect(input.messages[0].content).toContain('"neutral_summary"')
    expect(input.messages[0].content).toContain('primary language of the shared perspectives')
    expect(input).not.toHaveProperty('response_format')
  })

  it('accepts a complete SEA-LION chat completion containing fenced JSON', async () => {
    const provider = createCloudflareProvider({
      run: vi.fn().mockResolvedValue({
        choices: [{
          finish_reason: 'stop',
          message: { role: 'assistant', content: `\`\`\`json\n${JSON.stringify(result)}\n\`\`\`` },
        }],
      }),
    })
    expect(await provider.analyze({ shared: 'synthetic' })).toEqual(result)
  })

  it('rejects truncated completions and fenced JSON with surrounding text', async () => {
    const run = vi.fn().mockResolvedValue({
      choices: [{
        finish_reason: 'length',
        message: { role: 'assistant', content: JSON.stringify(result) },
      }],
    })
    const provider = createCloudflareProvider({ run })
    await expect(provider.analyze({ shared: 'synthetic' })).rejects.toThrow('invalid_response')
    run.mockResolvedValue({
      choices: [{
        finish_reason: 'stop',
        message: { role: 'assistant', content: `extra\n\`\`\`json\n${JSON.stringify(result)}\n\`\`\`` },
      }],
    })
    await expect(provider.analyze({ shared: 'synthetic' })).rejects.toThrow('invalid_response')
  })

  it('rejects malformed or oversized data without returning a result', async () => {
    const run = vi.fn().mockResolvedValue({ response: '{"neutral_summary":42}' })
    const provider = createCloudflareProvider({ run })
    await expect(provider.analyze({ shared: 'synthetic' })).rejects.toThrow(
      'invalid_response',
    )
    run.mockResolvedValue({ response: JSON.stringify(result) })
    await expect(provider.analyze('x'.repeat(4_094))).resolves.toEqual(result)
    await expect(provider.analyze('x'.repeat(4_095))).rejects.toThrow(
      'failed',
    )
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('times out when the binding does not return', async () => {
    vi.useFakeTimers()
    try {
      const provider = createCloudflareProvider({
        run: () => new Promise(() => {}),
      })
      const pending = expect(provider.analyze({ shared: 'synthetic' })).rejects.toThrow(
        'timed_out',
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
      'provider_unavailable',
    )
  })
})
