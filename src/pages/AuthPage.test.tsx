import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../locales/i18n'

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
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
        signInWithOAuth: mocks.signInWithOAuth,
        signOut: mocks.signOut,
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
    },
  }),
}))

import { AccountPage, AuthPage } from './AuthPage'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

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
  mocks.signInWithOAuth.mockResolvedValue({ error: null })
})

describe('Google OAuth availability', () => {
  it('describes cloud storage rather than local-only development in production', () => {
    vi.stubEnv('DEV', false)
    render(<MemoryRouter><AuthPage kind="signIn" /></MemoryRouter>)
    expect(screen.getByText('私人测试：账户及伴侣数据存储于已配置的云服务。')).toBeVisible()
  })

  it('starts Google OAuth with a same-origin callback when enabled locally', async () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true')
    render(<MemoryRouter><AuthPage kind="signIn" /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: '使用 Google 登录' }))
    await waitFor(() => expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google', options: { redirectTo: `${window.location.origin}/account` },
    }))
  })

  it('keeps Google sign-in hidden in production until hosted Auth is enabled', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true')
    render(<MemoryRouter><AuthPage kind="signIn" /></MemoryRouter>)
    expect(screen.queryByRole('button', { name: '使用 Google 登录' })).not.toBeInTheDocument()
    expect(screen.getByText('Google 登录尚未配置。')).toBeVisible()
  })

  it('supports the production UI behind both hosted Auth and Google flags', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_HOSTED_AUTH_ENABLED', 'true')
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true')
    render(<MemoryRouter><AuthPage kind="signIn" /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: '使用 Google 登录' }))
    await waitFor(() => expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google', options: { redirectTo: `${window.location.origin}/account` },
    }))
  })

  it('reports a provider failure without exposing details', async () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true')
    mocks.signInWithOAuth.mockResolvedValue({ error: new Error('private provider details') })
    render(<MemoryRouter><AuthPage kind="signIn" /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: '使用 Google 登录' }))
    expect(await screen.findByText('无法启动 Google 登录，请稍后重试。')).toBeVisible()
    expect(screen.queryByText('private provider details')).not.toBeInTheDocument()
  })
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
