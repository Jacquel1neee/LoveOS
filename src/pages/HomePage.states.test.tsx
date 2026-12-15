import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HomePage } from './HomePage'

const state = vi.hoisted(() => ({
  auth: vi.fn(),
  couple: vi.fn(),
  retry: vi.fn(),
}))
vi.mock('../features/auth/AuthContext', () => ({ useAuth: state.auth }))
vi.mock('../features/couple/useCouple', () => ({ useCouple: state.couple }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({
  t: (key: string) => key,
  i18n: { resolvedLanguage: 'en' },
}) }))

function show() {
  render(<MemoryRouter><HomePage /></MemoryRouter>)
}

beforeEach(() => {
  vi.clearAllMocks()
  state.auth.mockReturnValue({ client: {}, loading: false, session: { user: { id: 'a', email_confirmed_at: '2026-12-15' } } })
  state.couple.mockReturnValue({ isError: false, isPending: false, isFetching: false, data: { couple: null }, refetch: state.retry })
})
afterEach(cleanup)

describe('authenticated home states', () => {
  it('shows a single retryable error rather than the guest welcome page', () => {
    state.couple.mockReturnValue({ isError: true, isPending: false, isFetching: false, refetch: state.retry })
    show()
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.queryByText('home.heroTitle')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.retry).toHaveBeenCalledTimes(1)
  })
  it('offers a binding link when the account has no couple', () => {
    show()
    expect(screen.getByRole('link', { name: 'missions.openCouple' })).toHaveAttribute('href', '/couple/invite')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('waits for auth restoration without displaying the welcome hero', () => {
    state.auth.mockReturnValue({ client: {}, loading: true, session: null })
    show()
    expect(screen.getByRole('status')).toHaveTextContent('auth.loading')
    expect(screen.queryByText('home.heroTitle')).not.toBeInTheDocument()
  })
})
