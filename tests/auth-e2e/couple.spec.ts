import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

const localUrl = 'http://127.0.0.1:54321'
const password = 'LocalTest123!'

function keys() {
  const status = execFileSync(
    './node_modules/.bin/supabase',
    ['status', '-o', 'env'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  )
  const value = (name: string) => {
    const match = status.match(new RegExp(`^${name}="([^"]+)"`, 'm'))
    if (!match) throw new Error(`Missing local ${name}`)
    return match[1]
  }
  if (value('API_URL') !== localUrl)
    throw new Error('Tests require local Supabase')
  return { anon: value('ANON_KEY'), service: value('SERVICE_ROLE_KEY') }
}

async function signInAndProfile(page: Page, email: string, name: string) {
  await page.goto('/account/sign-in')
  await page.getByLabel('电子邮箱').fill(email)
  await page.getByLabel('密码', { exact: true }).fill(password)
  await page.getByRole('button', { name: '继续' }).click()
  await expect(page).toHaveURL(/\/account$/)
  await page.getByLabel('显示名称').fill(name)
  await page.getByRole('button', { name: '保存个人资料' }).click()
  await expect(page.getByRole('status')).toContainText('个人资料已保存')
  await page.goto('/couple/invite')
}

async function bind(
  creator: Page,
  recipient: Page,
  creatorName: string,
  recipientName: string,
) {
  await creator.getByRole('button', { name: '创建邀请码' }).click()
  const code = await creator.getByLabel('邀请码', { exact: true }).inputValue()
  expect(code).toMatch(/^[a-f0-9]{64}$/)
  await expect(
    creator.getByRole('img', { name: '邀请链接二维码' }),
  ).toBeVisible()
  await recipient.goto(`/couple/invite#token=${code}`)
  await expect(recipient.getByLabel('输入伴侣的邀请码')).toHaveValue(code)
  await expect(recipient).toHaveURL(/\/couple\/invite$/)
  await recipient.getByRole('button', { name: '查看邀请' }).click()
  await expect(recipient.getByText(`来自 ${creatorName} 的邀请`)).toBeVisible()
  await recipient.getByRole('button', { name: '接受邀请' }).click()
  await expect(
    recipient.getByText('等待邀请人确认', { exact: true }),
  ).toBeVisible()
  await creator.getByRole('button', { name: '刷新状态' }).click()
  await expect(
    creator.getByText(`${recipientName} 已接受，请确认身份。`),
  ).toBeVisible()
  await creator.getByRole('button', { name: '确认绑定' }).click()
  await expect(creator.getByText(`伴侣：${recipientName}`)).toBeVisible()
  await recipient.getByRole('button', { name: '刷新状态' }).click()
  await expect(recipient.getByText(`伴侣：${creatorName}`)).toBeVisible()
  return code
}

test('four independent users bind two couples and unbinding revokes access', async ({
  browser,
}) => {
  const localKeys = keys()
  const admin = createClient(localUrl, localKeys.service, {
    auth: { persistSession: false },
  })
  const users: { id: string; email: string }[] = []
  const contexts: BrowserContext[] = []
  const pages: Page[] = []
  const errors: unknown[] = []
  try {
    for (let index = 0; index < 4; index++) {
      const email = `loveos-couple-${randomUUID()}@example.test`
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      })
      if (error || !data.user)
        throw error ?? new Error('Fixture creation failed')
      users.push({ id: data.user.id, email })
      const context = await browser.newContext({
        baseURL: 'http://127.0.0.1:5173',
      })
      contexts.push(context)
      const page = await context.newPage()
      pages.push(page)
      await signInAndProfile(page, email, `Partner ${index + 1}`)
    }

    await pages[1].getByLabel('输入伴侣的邀请码').fill('bad')
    await pages[1].getByRole('button', { name: '查看邀请' }).click()
    await expect(pages[1].getByRole('alert')).toContainText('邀请无效')
    await pages[0].getByRole('button', { name: '创建邀请码' }).click()
    const newCode = await pages[0]
      .getByLabel('邀请码', { exact: true })
      .inputValue()
    await pages[1].getByLabel('输入伴侣的邀请码').fill(newCode)
    await pages[1].getByRole('button', { name: '查看邀请' }).click()
    await pages[1].getByRole('button', { name: '接受邀请' }).click()
    await pages[1].getByRole('button', { name: '拒绝' }).click()
    await pages[0].getByRole('button', { name: '刷新状态' }).click()
    await expect(
      pages[0].getByRole('button', { name: '确认绑定' }),
    ).toHaveCount(0)
    await pages[0].getByRole('button', { name: '创建邀请码' }).click()
    const cancelledCode = await pages[0]
      .getByLabel('邀请码', { exact: true })
      .inputValue()
    await pages[0].getByRole('button', { name: '取消邀请' }).click()
    await pages[1].getByLabel('输入伴侣的邀请码').fill(cancelledCode)
    await pages[1].getByRole('button', { name: '查看邀请' }).click()
    await expect(pages[1].getByRole('alert')).toContainText('邀请无效')
    await pages[1].goto('/account')
    await pages[1].getByRole('button', { name: '退出登录' }).click()
    await expect(pages[1]).toHaveURL(/\/account\/sign-in$/)
    await pages[1].goto('/couple/invite')
    await expect(
      pages[1].getByText('请先登录，然后重新打开邀请链接。'),
    ).toBeVisible()
    await expect(pages[1].getByText('伴侣：Partner 1')).toHaveCount(0)
    await signInAndProfile(pages[1], users[1].email, 'Partner 2')
    const usedCode = await bind(pages[0], pages[1], 'Partner 1', 'Partner 2')
    await bind(pages[2], pages[3], 'Partner 3', 'Partner 4')
    await pages[0].reload()
    await expect(pages[0].getByText('伴侣：Partner 2')).toBeVisible()
    await pages[0].goto('/')
    await expect(pages[0].getByText('你的显示名称：Partner 1')).toBeVisible()
    await expect(pages[0].getByText('伴侣：Partner 2')).toBeVisible()
    await pages[0].goto('/couple/invite')

    const clients = users.map(() =>
      createClient(localUrl, localKeys.anon, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    )
    for (let index = 0; index < 4; index++) {
      const { error } = await clients[index].auth.signInWithPassword({
        email: users[index].email,
        password,
      })
      if (error) throw error
    }
    const a = await clients[0].rpc('my_couple')
    const b = await clients[2].rpc('my_couple')
    if (a.error || b.error) throw a.error ?? b.error
    expect(a.data).toHaveLength(1)
    expect(b.data).toHaveLength(1)
    const cross = await clients[0]
      .from('couples')
      .select('id')
      .eq('id', b.data[0].id)
    if (cross.error) throw cross.error
    expect(cross.data).toHaveLength(0)

    await pages[1].getByRole('button', { name: '解除绑定' }).click()
    await pages[1].getByRole('button', { name: '确认解除' }).click()
    await expect(
      pages[1].getByRole('button', { name: '创建邀请码' }),
    ).toBeVisible()
    await expect(
      pages[0].getByRole('button', { name: '创建邀请码' }),
    ).toBeVisible({ timeout: 12_000 })
    const former = await clients[0]
      .from('couples')
      .select('id')
      .eq('id', a.data[0].id)
    if (former.error) throw former.error
    expect(former.data).toHaveLength(0)
    await expect(pages[2].getByText('伴侣：Partner 4')).toBeVisible()
    await pages[1].getByLabel('输入伴侣的邀请码').fill(usedCode)
    await pages[1].getByRole('button', { name: '查看邀请' }).click()
    await expect(pages[1].getByRole('alert')).toContainText('邀请无效')
  } catch (error) {
    errors.push(error)
  } finally {
    for (const context of contexts) {
      try {
        await context.close()
      } catch (error) {
        errors.push(error)
      }
    }
    for (const user of users) {
      const { error } = await admin.auth.admin.deleteUser(user.id)
      if (error) errors.push(error)
    }
  }
  if (errors.length)
    throw new AggregateError(errors, 'Couple browser flow failed')
})
