import { z } from 'zod'
import { mediationResultSchema } from '../../src/features/ai/mediationSchema'
import type { AiProvider } from './provider'

export const cloudflareModel = '@cf/openai/gpt-oss-20b'

export class CloudflareAiError extends Error {
  readonly state: 'failed' | 'timed_out' | 'provider_unavailable' | 'invalid_response'

  constructor(state: 'failed' | 'timed_out' | 'provider_unavailable' | 'invalid_response') {
    super(state)
    this.state = state
  }
}

export interface WorkersAiBinding {
  run(
    model: string,
    input: {
      messages: { role: 'system' | 'user'; content: string }[]
      stream: false
      max_tokens: number
      response_format: { type: 'json_schema'; json_schema: object }
    },
  ): Promise<unknown>
}

export function createCloudflareProvider(ai: WorkersAiBinding): AiProvider {
  return {
    name: 'cloudflare-workers-ai',
    model: cloudflareModel,
    async analyze(canonicalContent) {
      const content = JSON.stringify(canonicalContent)
      if (!content || new TextEncoder().encode(content).length > 16_384)
        throw new CloudflareAiError('failed')

      let timeout: ReturnType<typeof setTimeout> | undefined
      let output: unknown
      try {
        output = await Promise.race([
          ai.run(cloudflareModel, {
            messages: [
              {
                role: 'system',
                content:
                  'You are a supportive relationship communication assistant, not a judge or therapist. Distinguish reported events from facts. Respect boundaries. Never diagnose, assign blame scores, recommend punishment or deductions, or encourage forced reconciliation. Use only the shared perspectives provided and do not invent facts.',
              },
              { role: 'user', content },
            ],
            stream: false,
            max_tokens: 2048,
            response_format: {
              type: 'json_schema',
              json_schema: z.toJSONSchema(mediationResultSchema),
            },
          }).catch(() => {
            throw new CloudflareAiError('provider_unavailable')
          }),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new CloudflareAiError('timed_out')), 60_000)
          }),
        ])
      } finally {
        if (timeout !== undefined) clearTimeout(timeout)
      }

      const envelope = z.object({ response: z.unknown() }).safeParse(output)
      if (!envelope.success) throw new CloudflareAiError('invalid_response')
      let result: unknown = envelope.data.response
      if (typeof result === 'string') {
        try {
          result = JSON.parse(result) as unknown
        } catch {
          throw new CloudflareAiError('invalid_response')
        }
      }
      const validated = mediationResultSchema.safeParse(result)
      if (!validated.success) throw new CloudflareAiError('invalid_response')
      return validated.data
    },
  }
}
