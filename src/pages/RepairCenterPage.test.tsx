import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '../locales/i18n'

const mocks = vi.hoisted(() => ({
  createAiMediationRequest: vi.fn(),
  loadAiMediation: vi.fn(),
  grantAiConsent: vi.fn(),
}))

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({
    client: {},
    loading: false,
    session: {
      user: {
        id: '10000000-0000-4000-8000-000000000001',
        email_confirmed_at: '2026-01-01T00:00:00.000Z',
      },
    },
  }),
}))

vi.mock('../features/couple/useCouple', () => ({
  useCouple: () => ({
    data: { couple: { id: '20000000-0000-4000-8000-000000000001' } },
    isPending: false,
  }),
}))

vi.mock('../features/repair/useRepair', () => ({
  useRepair: () => ({
    data: {
      sessions: [{
        id: '30000000-0000-4000-8000-000000000001',
        state: 'accepted',
        topic: 'A scheduling disagreement',
        message: 'A synthetic issue',
        initiator_user_id: '10000000-0000-4000-8000-000000000001',
        recipient_user_id: '10000000-0000-4000-8000-000000000002',
      }],
      programs: [],
      templates: [],
      activities: [],
      approvals: [],
    },
    isPending: false,
    isError: false,
  }),
}))

vi.mock('../features/ai/aiService', () => ({
  createAiMediationRequest: mocks.createAiMediationRequest,
  createRepairAiSuggestion: vi.fn(),
  approveRepairAiSuggestion: vi.fn(),
  createRepairAiMission: vi.fn(),
  grantAiConsent: mocks.grantAiConsent,
  loadAiMediation: mocks.loadAiMediation,
  publishAiResult: vi.fn(),
  reserveAiQuota: vi.fn(),
  withdrawAiConsent: vi.fn(),
}))

import { RepairCenterPage } from './RepairCenterPage'

const request = {
  id: '40000000-0000-4000-8000-000000000001',
  session_id: '30000000-0000-4000-8000-000000000001',
  couple_id: '20000000-0000-4000-8000-000000000001',
  requester_user_id: '10000000-0000-4000-8000-000000000001',
  provider: 'cloudflare-workers-ai' as const,
  model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  content_hash: 'abc123',
  canonical_content: { shared: 'Discussing a schedule calmly.' },
  state: 'awaiting_consent' as const,
  result: null,
  idempotency_key: '50000000-0000-4000-8000-000000000001',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  consent_withdrawn_at: null,
  output_locale: 'en' as const,
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <RepairCenterPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.clearAllMocks()
  vi.stubEnv('DEV', true)
  mocks.loadAiMediation.mockResolvedValue({
    requests: [request],
    consents: [],
    suggestions: [],
  })
  mocks.grantAiConsent.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('trusted cloud AI consent UI', () => {
  it('passes the selected interface locale into the immutable AI request configuration', async () => {
    await i18n.changeLanguage('zh-TW')
    mocks.createAiMediationRequest.mockResolvedValue('40000000-0000-4000-8000-000000000002')
    mocks.loadAiMediation.mockResolvedValue({ requests: [], consents: [], suggestions: [] })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '建立 AI 分析請求' }))
    await waitFor(() => expect(mocks.createAiMediationRequest).toHaveBeenCalledWith(
      expect.anything(),
      '30000000-0000-4000-8000-000000000001',
      'ollama-local',
      'qwen3:4b',
      expect.any(String),
      'zh-TW',
    ))
  })

  it('requires opening and acknowledging the exact snapshot before granting consent', async () => {
    renderPage()

    const snapshotDisclosure = await screen.findByText('Review the complete snapshot to be sent')
    expect(
      screen.getByText((_content, element) => element?.tagName === 'PRE'),
    ).toHaveTextContent('Discussing a schedule calmly.')
    const review = screen.getByRole('checkbox', {
      name: 'I reviewed this exact snapshot and agree to processing by the named provider and model',
    })
    expect(review).toBeDisabled()

    fireEvent.click(snapshotDisclosure)
    await waitFor(() => expect(review).toBeEnabled())
    fireEvent.click(review)
    const consent = screen.getByRole('button', {
      name: 'I consent to processing selected shared content',
    })
    expect(consent).toBeEnabled()
    fireEvent.click(consent)

    await waitFor(() => expect(mocks.grantAiConsent).toHaveBeenCalledWith(
      expect.anything(),
      request.id,
    ))
  })

  it('keeps hosted AI unavailable when the endpoint is invalid, even with its flag set', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TRUSTED_CLOUD_AI_ENABLED', 'true')
    vi.stubEnv('VITE_TRUSTED_CLOUD_AI_ENDPOINT', 'https://not-a-worker.invalid/ai')
    mocks.loadAiMediation.mockResolvedValue({
      requests: [],
      consents: [],
      suggestions: [],
    })
    renderPage()

    expect(await screen.findByText(/Hosted AI is disabled until/)).toBeVisible()
    expect(screen.queryByRole('option', { name: /Cloudflare Workers AI/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create AI analysis request' })).toBeDisabled()
    expect(mocks.createAiMediationRequest).not.toHaveBeenCalled()
  })
})
