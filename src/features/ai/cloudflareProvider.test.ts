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
    expect(input.messages[0].content).toContain('Write every user-facing text value in English')
    expect(input.messages[0].content).toContain('never copy JSON keys or technical identifiers')
    expect(input.response_format).toMatchObject({
      type: 'json_schema',
      json_schema: expect.objectContaining({ type: 'object', additionalProperties: false }),
    })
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

  it.each([
    ['zh-CN', '这是一段清晰的中文摘要。'],
    ['zh-TW', '這是一段清晰的中文摘要。'],
    ['ms', 'Saya memahami perasaan anda dan keperluan pasangan.'],
  ] as const)('instructs and accepts user-facing text in %s', async (locale, summary) => {
    const localized = { ...result, neutral_summary: summary }
    const run = vi.fn().mockResolvedValue({ response: JSON.stringify(localized) })
    const provider = createCloudflareProvider({ run })
    expect(await provider.analyze({ synthetic: true }, locale)).toEqual(localized)
    const [, input] = run.mock.calls[0]
    expect(input.messages[0].content).toContain('every user-facing text value')
  })

  it.each([
    ['zh-CN', 'This is a clear summary of their relationship.'],
    ['zh-TW', 'This is a clear summary of their relationship.'],
    ['ms', 'This is a clear summary of their relationship.'],
  ] as const)('rejects English output for %s', async (locale, summary) => {
    const provider = createCloudflareProvider({
      run: vi.fn().mockResolvedValue({ response: JSON.stringify({ ...result, neutral_summary: summary }) }),
    })
    await expect(provider.analyze({ synthetic: true }, locale)).rejects.toThrow('invalid_response')
  })

  it('rejects truncated completions and fenced JSON with surrounding text', async () => {
    const run = vi.fn().mockResolvedValue({
      choices: [{
        finish_reason: 'length',
        message: { role: 'assistant', content: JSON.stringify(result) },
      }],
    })
    const provider = createCloudflareProvider({ run })
    await expect(provider.analyze({ shared: 'synthetic' })).rejects.toMatchObject({
      state: 'invalid_response', category: 'output_truncated',
    })
    run.mockResolvedValue({
      choices: [{
        finish_reason: 'stop',
        message: { role: 'assistant', content: `extra\n\`\`\`json\n${JSON.stringify(result)}\n\`\`\`` },
      }],
    })
    await expect(provider.analyze({ shared: 'synthetic' })).rejects.toMatchObject({
      state: 'invalid_response', category: 'invalid_json',
    })
  })

  it.each([
    ['invalid_json', { response: '{not-json' }],
    ['missing_required_fields', { response: JSON.stringify({ neutral_summary: 'The partners should talk.' }) }],
    ['incorrect_field_types', { response: JSON.stringify({ ...result, neutral_summary: 42 }) }],
    ['language_validation', { response: JSON.stringify({ ...result, neutral_summary: 'The partners should talk.' }) }],
    ['provider_envelope_mismatch', { unexpected: JSON.stringify(result) }],
  ] as const)('classifies synthetic %s failures without retaining provider text', async (category, output) => {
    const provider = createCloudflareProvider({ run: vi.fn().mockResolvedValue(output) })
    await expect(provider.analyze({ synthetic: true }, category === 'language_validation' ? 'ms' : 'en'))
      .rejects.toMatchObject({ state: 'invalid_response', category })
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
