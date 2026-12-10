import { mediationResultSchema, type MediationResult } from './mediationSchema'
import type { AiOutputLocale } from './outputLanguage'

export type MediationProvider = 'ollama-local' | 'cloudflare-workers-ai'

export interface AiMediationProvider {
  provider: MediationProvider
  model: string
  analyze(canonicalContent: unknown, outputLocale?: AiOutputLocale): Promise<MediationResult>
}

export function createOllamaProvider(model = 'qwen3:4b'): AiMediationProvider {
  return {
    provider: 'ollama-local',
    model,
    async analyze(canonicalContent) {
      if (
        !import.meta.env.DEV ||
        !['localhost', '127.0.0.1'].includes(window.location.hostname)
      ) {
        throw new Error('Local Ollama inference is unavailable outside development')
      }
      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 90_000)
      try {
        const response = await fetch('/ollama/api/chat', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: false,
            think: false,
            format: 'json',
            messages: [
              {
                role: 'system',
                content:
                  'You are a supportive relationship communication assistant, not a judge or therapist. Distinguish reported events from facts. Respect boundaries. Never diagnose, assign blame scores, recommend punishment or deductions, or encourage forced reconciliation. Output only valid JSON matching the requested fields.',
              },
              {
                role: 'user',
                content:
                  'Return a JSON mediation result for this selected shared perspective data. Use only the provided fields. Do not invent facts. ' +
                  JSON.stringify(canonicalContent),
              },
            ],
          }),
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Ollama provider unavailable')
        const payload = (await response.json()) as { message?: { content?: string } }
        const content = payload.message?.content
        if (!content) throw new Error('Invalid Ollama response')
        const parsed = JSON.parse(content) as unknown
        const validated = mediationResultSchema.safeParse(parsed)
        if (!validated.success) throw new Error('Invalid AI response schema')
        return validated.data
      } finally {
        window.clearTimeout(timeout)
      }
    },
  }
}
