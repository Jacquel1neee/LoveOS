export interface AiProvider {
  name: 'cloudflare-workers-ai' | 'ollama-local'
  model: string
  analyze(prompt: unknown): Promise<unknown>
}
