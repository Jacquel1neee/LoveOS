import { expect, test } from '@playwright/test'

test('serves an installable PWA manifest with required app icons', async ({
  request,
}) => {
  const response = await request.get('/manifest.webmanifest')
  expect(response.ok()).toBe(true)

  const manifest = await response.json()
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
      expect.objectContaining({
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      }),
    ]),
  )
})

test('opens a cached public screen after the app goes offline', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.goto('/missions')

  await expect(page.getByRole('heading', { name: '共同任务' })).toBeVisible()
})

test('mobile navigation opens the repair center screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page
    .getByRole('navigation', { name: '主导航' })
    .getByRole('link', { name: '修复' })
    .click()

  await expect(page.getByRole('heading', { name: '关系修复中心' })).toBeVisible()
  await expect(
    page.getByRole('status'),
  ).toContainText('本地认证服务尚未配置或不可用。')
})
