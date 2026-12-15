import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'
import i18n from './locales/i18n'
import { usePreferencesStore } from './stores/preferences'

const queryClients: QueryClient[] = []

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: 0, retry: false } },
  })
  queryClients.push(queryClient)
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  queryClients.forEach((queryClient) => queryClient.clear())
  queryClients.length = 0
  usePreferencesStore.setState({ theme: 'system' })
  document.documentElement.dataset.theme = 'light'
  void i18n.changeLanguage('zh-CN')
  window.history.replaceState({}, '', '/')
})

describe('LoveOS application shell', () => {
  it('navigates between the five primary sections', async () => {
    renderApp()

    fireEvent.click(screen.getAllByRole('link', { name: '任务' })[0])

    expect(await screen.findByRole('heading', { name: '共同任务' })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
    expect(
      screen
        .getAllByRole('navigation', { name: '主导航' })[0]
        .querySelectorAll('a'),
    ).toHaveLength(5)
  })

  it('shows the wallet route with an explicit backend-unavailable state', async () => {
    window.history.replaceState({}, '', '/wallet')
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Love 钱包' }),
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
  })

  it('shows the reward market route with an explicit backend-unavailable state', async () => {
    window.history.replaceState({}, '', '/rewards')
    renderApp()

    expect(
      await screen.findByRole('heading', { name: '心愿市集' }),
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
  })

  it('shows the love inventory route with an explicit backend-unavailable state', async () => {
    window.history.replaceState({}, '', '/inventory')
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Love 库存' }),
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
  })

  it('shows the love gifts route with an explicit backend-unavailable state', async () => {
    window.history.replaceState({}, '', '/gifts')
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Love 礼物基金' }),
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
  })

  it('shows the love rules route with an explicit backend-unavailable state', async () => {
    window.history.replaceState({}, '', '/rules')
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Love 规则' }),
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
  })

  it('shows the love deductions route with an explicit backend-unavailable state', async () => {
    window.history.replaceState({}, '', '/deductions')
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Love 扣分' }),
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
  })

  it('shows the love challenges route with an explicit backend-unavailable state', async () => {
    window.history.replaceState({}, '', '/challenges')
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Love 挑战' }),
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
  })

  it('applies the selected appearance', async () => {
    renderApp()
    fireEvent.click(screen.getAllByRole('link', { name: '我的' })[0])
    fireEvent.click(await screen.findByRole('button', { name: '深色' }))

    expect(screen.getByRole('button', { name: '深色' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('changes the interface language', async () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: '简' }))
    fireEvent.click(screen.getByRole('option', { name: 'English' }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Welcome to LoveOS' }),
      ).toBeVisible()
    })
  })
})
