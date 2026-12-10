import { z } from 'zod'
import { mediationResultSchema } from '../../src/features/ai/mediationSchema'
import { trustedCloudAiModel } from '../../src/features/ai/constants'
import type { AiProvider } from './provider'

export const cloudflareModel = trustedCloudAiModel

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
    },
  ): Promise<unknown>
}

export function createCloudflareProvider(ai: WorkersAiBinding): AiProvider {
  return {
    name: 'cloudflare-workers-ai',
    model: cloudflareModel,
    async analyze(canonicalContent) {
      const content = JSON.stringify(canonicalContent)
      if (!content || new TextEncoder().encode(content).length > 4_096)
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
                  `You are a supportive relationship communication assistant, not a judge or therapist. Distinguish reported events from facts. Respect boundaries. Never diagnose, assign blame scores, recommend punishment or deductions, or encourage forced reconciliation. Use only the shared perspectives provided and do not invent facts. Write all human-readable text in the primary language of the shared perspectives. Return exactly one JSON object matching this JSON Schema, without markdown or extra prose: ${JSON.stringify(z.toJSONSchema(mediationResultSchema))}`,
              },
              { role: 'user', content },
            ],
            stream: false,
            max_tokens: 1024,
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

      let result: unknown
      if (output && typeof output === 'object' && 'choices' in output) {
        const envelope = z.object({
          choices: z.array(z.object({
            finish_reason: z.literal('stop'),
            message: z.object({ role: z.literal('assistant'), content: z.string() }),
          })).length(1),
        }).safeParse(output)
        if (!envelope.success) throw new CloudflareAiError('invalid_response')
        result = envelope.data.choices[0].message.content
      } else {
        const envelope = z.object({ response: z.unknown() }).safeParse(output)
        if (!envelope.success) throw new CloudflareAiError('invalid_response')
        result = envelope.data.response
      }
      if (typeof result === 'string') {
        try {
          const text = result.trim()
          const fenced = /^```json[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/i.exec(text)
          result = JSON.parse(fenced ? fenced[1] : text) as unknown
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
