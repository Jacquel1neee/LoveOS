import type { AiProvider } from './provider'

export function createOllamaProvider(model: string, baseUrl: string): AiProvider {
  return {
    name: 'ollama-local',
    model,
    async analyze(prompt) {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          format: 'json',
          messages: [{ role: 'user', content: JSON.stringify(prompt) }],
        }),
      })
      if (!response.ok) throw new Error('Ollama provider unavailable')
      const payload = (await response.json()) as { message?: { content?: string } }
      if (!payload.message?.content) throw new Error('Invalid Ollama response')
      return JSON.parse(payload.message.content) as unknown
    },
  }
}
