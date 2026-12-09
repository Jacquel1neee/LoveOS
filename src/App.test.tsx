import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'
import i18n from './locales/i18n'
import { usePreferencesStore } from './stores/preferences'

afterEach(() => {
  cleanup()
  usePreferencesStore.setState({ theme: 'system' })
  document.documentElement.dataset.theme = 'light'
  void i18n.changeLanguage('zh-CN')
  window.history.replaceState({}, '', '/')
})

describe('LoveOS application shell', () => {
  it('navigates between the five primary sections', async () => {
    render(<App />)

    fireEvent.click(screen.getAllByRole('link', { name: '任务' })[0])

    expect(await screen.findByRole('status')).toHaveTextContent(
      '本地认证服务尚未配置或不可用。',
    )
    expect(
      screen
        .getAllByRole('navigation', { name: '主导航' })[0]
        .querySelectorAll('a'),
    ).toHaveLength(5)
  })

  it('applies the selected appearance', () => {
    render(<App />)
    fireEvent.click(screen.getAllByRole('link', { name: '我的' })[0])
    fireEvent.click(screen.getByRole('button', { name: '深色' }))

    expect(screen.getByRole('button', { name: '深色' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('changes the interface language', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '简' }))
    fireEvent.click(screen.getByRole('option', { name: 'English' }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Welcome to LoveOS' }),
      ).toBeVisible()
    })
  })
})
