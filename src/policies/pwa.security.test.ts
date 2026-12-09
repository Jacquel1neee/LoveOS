import { describe, expect, it } from 'vitest'
import { privateNavigationPaths } from './pwa'

describe('service worker navigation fallback policy', () => {
  it.each([
    '/account',
    '/account/reset',
    '/couple/invite',
    '/api/private-data',
    '/auth/callback',
    '/private/messages',
  ])('does not serve the public application shell for %s', (path) => {
    expect(privateNavigationPaths.some((pattern) => pattern.test(path))).toBe(
      true,
    )
  })

  it('keeps ordinary public app routes eligible for the application shell', () => {
    expect(
      privateNavigationPaths.some((pattern) => pattern.test('/missions')),
    ).toBe(false)
  })
})
