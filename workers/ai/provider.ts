import type { AiOutputLocale } from '../../src/features/ai/outputLanguage'

export interface AiProvider {
  name: 'cloudflare-workers-ai' | 'ollama-local'
  model: string
  analyze(prompt: unknown, outputLocale?: AiOutputLocale): Promise<unknown>
}
