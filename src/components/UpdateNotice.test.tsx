import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '../locales/i18n'
import { UpdateNotice } from './UpdateNotice'

const original = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker')

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  if (original) Object.defineProperty(navigator, 'serviceWorker', original)
  else Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('PWA updates', () => {
  it('waits for the user to apply an installed update', async () => {
    vi.stubEnv('PROD', true)
    const waiting = Object.assign(new EventTarget(), {
      state: 'installed',
      postMessage: vi.fn(),
    })
    const registration = Object.assign(new EventTarget(), { waiting, installing: null })
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: {},
      register: vi.fn().mockResolvedValue(registration),
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true, value: serviceWorker,
    })
    render(<UpdateNotice />)
    expect(await screen.findByText('新版本已准备好。请先保存未提交的内容，再更新。')).toBeVisible()
    expect(waiting.postMessage).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '更新应用' }))
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('reports an update that never activates', async () => {
    vi.stubEnv('PROD', true)
    const waiting = Object.assign(new EventTarget(), {
      state: 'installed', postMessage: vi.fn(),
    })
    const registration = Object.assign(new EventTarget(), { waiting, installing: null })
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: {}, register: vi.fn().mockResolvedValue(registration),
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true, value: serviceWorker,
    })
    render(<UpdateNotice />)
    const button = await screen.findByRole('button', { name: '更新应用' })
    vi.useFakeTimers()
    fireEvent.click(button)
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByText('无法检查或应用更新，请稍后重试。')).toBeVisible()
  })

  it('reports a registration failure rather than claiming the app is up to date', async () => {
    vi.stubEnv('PROD', true)
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: null,
      register: vi.fn().mockRejectedValue(new Error('registration failed')),
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true, value: serviceWorker,
    })
    render(<UpdateNotice />)
    expect(await screen.findByText('无法检查或应用更新，请稍后重试。')).toBeVisible()
  })

  it('does not announce an update when the first service worker takes control', async () => {
    vi.stubEnv('PROD', true)
    const registration = Object.assign(new EventTarget(), { waiting: null, installing: null })
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: null, register: vi.fn().mockResolvedValue(registration),
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true, value: serviceWorker,
    })
    render(<UpdateNotice />)
    await act(async () => { await Promise.resolve() })
    act(() => serviceWorker.dispatchEvent(new Event('controllerchange')))
    expect(screen.queryByRole('button', { name: '更新应用' })).not.toBeInTheDocument()
  })

  it('asks before reloading when another tab activates an update', async () => {
    vi.stubEnv('PROD', true)
    const registration = Object.assign(new EventTarget(), { waiting: null, installing: null })
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: {}, register: vi.fn().mockResolvedValue(registration),
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true, value: serviceWorker,
    })
    render(<UpdateNotice />)
    await act(async () => { await Promise.resolve() })
    act(() => serviceWorker.dispatchEvent(new Event('controllerchange')))
    expect(screen.getByRole('button', { name: '更新应用' })).toBeVisible()
  })
})
