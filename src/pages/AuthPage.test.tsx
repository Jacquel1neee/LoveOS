import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../locales/i18n'

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  maybeSingle: vi.fn(),
}))

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({
    session: { user: { id: 'user-id', email: 'user@example.test' } },
    client: {
      rpc: mocks.rpc,
      auth: {
        signInWithOtp: mocks.signInWithOtp,
        verifyOtp: mocks.verifyOtp,
        signInWithPassword: mocks.signInWithPassword,
        signOut: mocks.signOut,
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
    },
  }),
}))

import { AccountPage } from './AuthPage'

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.maybeSingle.mockResolvedValue({ data: { display_name: 'Synthetic' }, error: null })
  mocks.rpc.mockImplementation((name: string) => Promise.resolve({
    data: name === 'prepare_account_deletion' ? 'challenge-id' : null,
    error: null,
  }))
  mocks.signInWithOtp.mockResolvedValue({ error: null })
  mocks.verifyOtp.mockResolvedValue({ data: { user: { id: 'user-id' } }, error: null })
  mocks.signOut.mockResolvedValue({ error: null })
})

async function prepareEmailDeletion() {
  render(<MemoryRouter><AccountPage /></MemoryRouter>)
  await screen.findByDisplayValue('Synthetic')
  fireEvent.click(screen.getByRole('button', { name: '删除账户' }))
  fireEvent.change(screen.getByLabelText('验证方式'), { target: { value: 'email' } })
  fireEvent.click(screen.getByRole('button', { name: '发送验证码' }))
  const code = await screen.findByLabelText(/请输入发送到你邮箱/)
  fireEvent.change(code, { target: { value: '123456' } })
  fireEvent.click(screen.getByLabelText('我了解这会删除双方的共同数据。'))
  fireEvent.click(screen.getByRole('button', { name: '永久删除账户' }))
}

describe('account deletion email reauthentication', () => {
  it('creates a challenge before sending a code and deletes only after verification', async () => {
    await prepareEmailDeletion()
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith(
      'delete_own_account', { challenge_id: 'challenge-id' },
    ))
    expect(mocks.rpc.mock.invocationCallOrder[0]).toBeLessThan(mocks.signInWithOtp.mock.invocationCallOrder[0])
    expect(mocks.signInWithOtp).toHaveBeenCalledWith({
      email: 'user@example.test', options: { shouldCreateUser: false },
    })
    expect(mocks.verifyOtp).toHaveBeenCalledWith({
      email: 'user@example.test', token: '123456', type: 'email',
    })
  })

  it('refuses deletion if verification returns another user', async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { user: { id: 'other-user' } }, error: null })
    await prepareEmailDeletion()
    await screen.findByRole('alert')
    expect(mocks.rpc).not.toHaveBeenCalledWith('delete_own_account', expect.anything())
  })
})
