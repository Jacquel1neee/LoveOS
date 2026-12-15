import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '../locales/i18n'
import { uxCopy } from '../locales/ux'

const mocks = vi.hoisted(() => ({
  couple: vi.fn(), refetch: vi.fn(), load: vi.fn(),
  client: {},
}))
vi.mock('../features/auth/AuthContext', () => ({ useAuth: () => ({
  client: mocks.client, loading: false,
  session: { user: { id: 'user-a', email_confirmed_at: '2026-01-01' } },
}) }))
vi.mock('../features/couple/useCouple', () => ({ useCouple: mocks.couple }))
vi.mock('../features/repair/repairService', async (original) => ({
  ...await original<typeof import('../features/repair/repairService')>(),
  loadRepairSessions: () => mocks.load({ sessions: [], perspectives: [] }),
  loadRepairPrograms: () => mocks.load({ programs: [], templates: [], activities: [], approvals: [] }),
}))
vi.mock('../features/ai/aiService', async (original) => ({
  ...await original<typeof import('../features/ai/aiService')>(),
  loadAiMediation: async () => ({ requests: [], consents: [], suggestions: [] }),
}))
vi.mock('../features/challenges/challengeService', async (original) => ({
  ...await original<typeof import('../features/challenges/challengeService')>(),
  loadChallenges: () => mocks.load({ challenges: [], templates: [] }),
}))
vi.mock('../features/gifts/giftService', async (original) => ({
  ...await original<typeof import('../features/gifts/giftService')>(),
  loadLoveGifts: () => mocks.load([]),
  expireLoveGifts: async () => 0,
  getLoveGiftBudgetSummary: async () => ({ monthly_limit_cents: 0, month_spent_cents: 0, remaining_cents: 0, warning: false }),
}))
vi.mock('../features/inventory/inventoryService', async (original) => ({
  ...await original<typeof import('../features/inventory/inventoryService')>(),
  loadLoveInventory: () => mocks.load({ items: [], usage: [] }),
  expireLoveInventory: async () => 0,
}))
vi.mock('../features/rules/ruleService', async (original) => ({
  ...await original<typeof import('../features/rules/ruleService')>(),
  loadLoveRulesWorkspace: () => mocks.load({ agreements: [], rules: [], approvals: [], templates: [] }),
  expireLoveAgreements: async () => 0,
}))
vi.mock('../features/deductions/deductionService', async (original) => ({
  ...await original<typeof import('../features/deductions/deductionService')>(),
  loadLoveDeductions: () => mocks.load({ reports: [] }),
  expireLoveViolationReports: async () => 0,
}))
import { RepairCenterPage } from './RepairCenterPage'
import { ChallengesPage } from './ChallengesPage'
import { GiftsPage } from './GiftsPage'
import { InventoryPage } from './InventoryPage'
import { RulesPage } from './RulesPage'
import { DeductionsPage } from './DeductionsPage'

const cases: [string, typeof RepairCenterPage][] = [
  ['repairCenter', RepairCenterPage], ['challenges', ChallengesPage],
  ['gifts', GiftsPage], ['inventory', InventoryPage],
  ['rules', RulesPage], ['deductions', DeductionsPage],
]
const connected = { couple: { id: 'couple-a', partner_user_id: 'user-b' } }
function parent(data: unknown, isPending = false, isError = false, isPaused = false) {
  mocks.couple.mockReturnValue({ data, isPending, isError, isPaused, refetch: mocks.refetch })
}
function renderPage(Page: typeof RepairCenterPage) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return render(<QueryClientProvider client={client}><MemoryRouter><Page /></MemoryRouter></QueryClientProvider>)
}
beforeEach(async () => {
  await i18n.changeLanguage('en')
  mocks.refetch.mockReset().mockResolvedValue(undefined)
  mocks.load.mockReset().mockImplementation(async (data: unknown) => data)
})
afterEach(cleanup)
describe.each(cases)('%s dependent query states', (name, Page) => {
  it('offers binding without starting disabled dependent queries', () => {
    parent({ couple: null })
    renderPage(Page)
    expect(screen.getByRole('heading', { name: i18n.t(`${name}.title`) })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: i18n.t('couple.open') })).toHaveAttribute('href', '/couple/invite')
    expect(mocks.load).not.toHaveBeenCalled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
  it('shows parent error and retries instead of pretending unbound', async () => {
    parent(undefined, false, true)
    renderPage(Page)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: uxCopy('en').retry }))
    // Retry first cancels the exact in-flight query, then calls refetch.
    await vi.waitFor(() => expect(mocks.refetch).toHaveBeenCalled())
    expect(mocks.load).not.toHaveBeenCalled()
  })
  it('shows loading while the parent is actually pending', () => {
    parent(undefined, true)
    renderPage(Page)
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('auth.loading'))
    expect(mocks.load).not.toHaveBeenCalled()
  })
  it('offers recovery for a paused parent instead of spinning forever', () => {
    parent(undefined, true, false, true)
    renderPage(Page)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: uxCopy('en').retry })).toBeInTheDocument()
  })
  it('renders an empty but usable workspace for a bound couple', async () => {
    parent(connected)
    renderPage(Page)
    expect(await screen.findByRole('heading', { name: i18n.t(`${name}.title`) })).toBeInTheDocument()
    expect(mocks.load).toHaveBeenCalled()
  })
  it('shows a recoverable child error when a bound query fails', async () => {
    parent(connected)
    mocks.load.mockRejectedValue(new Error('synthetic backend error'))
    renderPage(Page)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: uxCopy('en').retry })).toBeInTheDocument()
  })
})
