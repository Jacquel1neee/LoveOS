export default {
  async fetch(): Promise<Response> {
    return Response.json(
      {
        configured: false,
        message:
          'Cloudflare Workers AI is not configured. No remote inference is performed.',
      },
      { status: 503 },
    )
  },
}
