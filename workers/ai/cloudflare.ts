import type { AiProvider } from './provider'

export function createCloudflareProvider(model: string): AiProvider {
  return {
    name: 'cloudflare-workers-ai',
    model,
    async analyze() {
      throw new Error(
        'Cloudflare Workers AI is not configured. This local application does not infer remotely.',
      )
    },
  }
}
