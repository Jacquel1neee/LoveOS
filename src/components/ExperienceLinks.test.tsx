import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExperienceLinks } from './ExperienceLinks'

const state = vi.hoisted(() => ({ auth: vi.fn() }))
vi.mock('../features/auth/AuthContext', () => ({ useAuth: state.auth }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: 'en' } }) }))
afterEach(cleanup)
function show(path: string) { render(<MemoryRouter initialEntries={[path]}><ExperienceLinks /></MemoryRouter>) }
describe('contextual shortcuts', () => {
  it('does not show authenticated shortcuts to guests', () => {
    state.auth.mockReturnValue({ client: {}, loading: false, session: null })
    show('/rewards')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
  it('links directly to the wallet and reward inventory', () => {
    state.auth.mockReturnValue({ client: {}, loading: false, session: { user: { email_confirmed_at: '2026-12-15' } } })
    show('/rewards')
    expect(screen.getByRole('link', { name: 'wallet.title' })).toHaveAttribute('href', '/wallet')
    expect(screen.getByRole('link', { name: 'inventory.title' })).toHaveAttribute('href', '/inventory')
  })
})
