import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LegalLinks, LegalPage } from './LegalPage'
import { legalCopy, legalLocale } from './legalCopy'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { resolvedLanguage: 'zh-CN' } }),
}))

describe('public draft policy pages', () => {
  it('maps all supported locales and regional variants', () => {
    expect(['zh-CN', 'zh-TW', 'en', 'ms', 'zh-Hant-HK', 'ms-MY'].map(legalLocale))
      .toEqual(['zh-CN', 'zh-TW', 'en', 'ms', 'zh-TW', 'ms'])
  })
  it('contains all four policy bodies and draft warnings in every locale', () => {
    for (const copy of Object.values(legalCopy)) {
      expect(copy.notice).toContain('2026')
      expect(Object.keys(copy.policies)).toHaveLength(4)
      for (const policy of Object.values(copy.policies)) {
        expect(policy.title.length).toBeGreaterThan(0)
        expect(policy.paragraphs.length).toBeGreaterThanOrEqual(4)
        expect(policy.paragraphs.every((paragraph) => paragraph.length > 20)).toBe(true)
      }
    }
  })
  it('links to all public policies without any AuthProvider', () => {
    render(<MemoryRouter><LegalLinks /></MemoryRouter>)
    for (const [kind, policy] of Object.entries(legalCopy['zh-CN'].policies)) {
      expect(screen.getByRole('link', { name: policy.title }).getAttribute('href')).toBe(`/legal/${kind}`)
    }
    expect(screen.getByRole('link', { name: 'loveos3628@gmail.com' }).getAttribute('href'))
      .toBe('mailto:loveos3628@gmail.com')
  })
  it('renders a public policy route in the selected locale', () => {
    render(<MemoryRouter initialEntries={['/legal/privacy']}><Routes>
      <Route path="/legal/privacy" element={<LegalPage kind="privacy" />} />
    </Routes></MemoryRouter>)
    expect(screen.getByRole('heading', { name: '隐私政策' })).toBeTruthy()
    expect(screen.getByText(legalCopy['zh-CN'].notice)).toBeTruthy()
    expect(screen.getByRole('link', { name: '返回政策目录' }).getAttribute('href')).toBe('/legal')
  })
})
