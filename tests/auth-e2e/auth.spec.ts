import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { expect, test, type Page } from '@playwright/test'

const authUrl = 'http://127.0.0.1:54321'
const mailUrl = 'http://127.0.0.1:54324'
const password = 'LocalTest123!'

function localAdmin() {
  const status = execFileSync(
    './node_modules/.bin/supabase',
    ['status', '-o', 'env'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  )
  const value = (key: string) => {
    const match = status.match(new RegExp(`^${key}="([^"]+)"`, 'm'))
    if (!match) throw new Error(`Local Supabase status is missing ${key}`)
    return match[1]
  }
  if (value('API_URL') !== authUrl)
    throw new Error('Tests require local Supabase')
  return createClient(authUrl, value('SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

async function findTestUser(
  admin: ReturnType<typeof localAdmin>,
  email: string,
) {
  for (let pageNumber = 1; ; pageNumber++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page: pageNumber,
      perPage: 1000,
    })
    if (error) throw error
    const id = data.users.find((user) => user.email === email)?.id
    if (id || data.users.length < 1000) return id
  }
}

async function deleteTestUser(
  admin: ReturnType<typeof localAdmin>,
  id: string,
) {
  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) throw error
}

async function openEmailLink(page: Page, email: string, subject: string) {
  let link: string | undefined
  await expect
    .poll(async () => {
      const response = await fetch(`${mailUrl}/api/v1/messages`)
      if (!response.ok) throw new Error('Local mailbox unavailable')
      const list: {
        messages: { ID: string; Subject: string; To: { Address: string }[] }[]
      } = await response.json()
      const item = list.messages.find(
        (message) =>
          message.Subject.toLowerCase().includes(subject) &&
          message.To.some((recipient) => recipient.Address === email),
      )
      if (!item) return false
      const detailResponse = await fetch(`${mailUrl}/api/v1/message/${item.ID}`)
      if (!detailResponse.ok) throw new Error('Local email unavailable')
      const detail: { HTML: string } = await detailResponse.json()
      link = detail.HTML.match(
        /href="([^"]+\/auth\/v1\/verify\?[^"]+)"/,
      )?.[1]?.replaceAll('&amp;', '&')
      return Boolean(link)
    })
    .toBe(true)
  if (!link || new URL(link).origin !== authUrl)
    throw new Error('Invalid local email link')
  await page.goto(link)
}

test('registers, verifies, signs in, resets password and logs out through the UI', async ({
  page,
}) => {
  const email = `loveos-ui-${randomUUID()}@example.test`
  const admin = localAdmin()
  let userId: string | undefined
  const errors: unknown[] = []
  try {
    const { error } = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email,
      allow_signup: true,
    })
    if (error) throw error
    await page.goto('/account')
    await expect(page).toHaveURL(/\/account\/sign-in$/)
    await page.getByRole('link', { name: '注册' }).click()
    await expect(page.getByLabel('电子邮箱')).toHaveCSS('min-height', '46px')
    await page.getByLabel('电子邮箱').fill(email)
    await page.getByLabel('密码', { exact: true }).fill(password)
    await page.getByLabel('确认密码').fill(password)
    await page.getByRole('button', { name: '继续' }).click()
    await expect(page.getByRole('status')).toContainText('查看邮件')

    userId = await findTestUser(admin, email)
    if (!userId) throw new Error('Local test account was not created')

    await openEmailLink(page, email, 'confirm')
    await expect(page).toHaveURL(/\/account\/verified/)
    await expect(page.getByRole('status')).toContainText('验证链接已处理')
    await page.getByRole('link', { name: '打开账户' }).click()
    await expect(page.getByText(email, { exact: false })).toBeVisible()
    await page.getByLabel('显示名称').fill('LoveOS test user')
    await page.getByRole('button', { name: '保存个人资料' }).click()
    await expect(page.getByRole('status')).toContainText('个人资料已保存')
    await page.reload()
    await expect(page.getByText(email, { exact: false })).toBeVisible()
    await expect(page.getByLabel('显示名称')).toHaveValue('LoveOS test user')
    await page.getByRole('button', { name: '退出登录' }).click()
    await expect(page).toHaveURL(/\/account\/sign-in$/)

    await page.getByLabel('电子邮箱').fill(email)
    await page.getByLabel('密码', { exact: true }).fill('WrongPassword123!')
    await page.getByRole('button', { name: '继续' }).click()
    await expect(page.getByRole('alert')).toBeVisible()

    await page.getByRole('link', { name: '忘记密码？' }).click()
    await page.getByLabel('电子邮箱').fill(email)
    await page.getByRole('button', { name: '继续' }).click()
    await expect(page.getByRole('status')).toContainText('查看邮件')
    await openEmailLink(page, email, 'reset')
    await expect(page).toHaveURL(/\/account\/reset/)
    await page.getByLabel('密码', { exact: true }).fill('LocalTest456!')
    await page.getByLabel('确认密码').fill('LocalTest456!')
    await page.getByRole('button', { name: '继续' }).click()
    await expect(page.getByRole('status')).toContainText('密码已更新')
    await page.goto('/account')
    await page.getByRole('button', { name: '退出登录' }).click()
    await page.getByLabel('电子邮箱').fill(email)
    await page.getByLabel('密码', { exact: true }).fill('LocalTest456!')
    await page.getByRole('button', { name: '继续' }).click()
    await expect(page).toHaveURL(/\/account$/)
    await expect(page.getByLabel('显示名称')).toHaveValue('LoveOS test user')
    await page.getByRole('button', { name: '删除账户', exact: true }).click()
    await page.getByLabel('重新输入当前密码').fill('WrongPassword123!')
    await page.getByLabel('我了解这会删除双方的共同数据。').check()
    await page.getByRole('button', { name: '永久删除账户' }).click()
    await expect(page.getByRole('alert')).toContainText('删除未完成')
    await page.getByLabel('重新输入当前密码').fill('LocalTest456!')
    await page.getByRole('button', { name: '永久删除账户' }).click()
    await expect(page).toHaveURL(/\/account\/sign-in$/)
    await expect(page.getByRole('status')).toContainText('账户已删除。')
    userId = undefined
  } catch (error) {
    errors.push(error)
  } finally {
    try {
      if (!userId) userId = await findTestUser(admin, email)
      if (userId) await deleteTestUser(admin, userId)
    } catch (error) {
      errors.push(error)
    }
    const { error } = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email,
      allow_signup: false,
    })
    if (error) errors.push(error)
  }
  if (errors.length)
    throw new AggregateError(errors, 'Local browser test failed')
})

test('deletes an account after email-code reauthentication', async ({ page }) => {
  const email = `loveos-delete-ui-${randomUUID()}@example.test`
  const admin = localAdmin()
  let userId: string | undefined
  const errors: unknown[] = []
  try {
    const allowlist = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email,
      allow_signup: true,
    })
    if (allowlist.error) throw allowlist.error
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (created.error || !created.data.user)
      throw created.error ?? new Error('Local test account was not created')
    userId = created.data.user.id

    await page.goto('/account')
    await page.getByLabel('电子邮箱').fill(email)
    await page.getByLabel('密码', { exact: true }).fill(password)
    await page.getByRole('button', { name: '继续' }).click()
    await expect(page).toHaveURL(/\/account$/)
    await page.getByRole('button', { name: '删除账户', exact: true }).click()
    await page.getByLabel('验证方式').selectOption('email')
    await page.getByRole('button', { name: '发送验证码' }).click()
    const codeInput = page.getByLabel('请输入发送到你邮箱的六位验证码。删除请求在五分钟后失效。')
    await expect(codeInput).toBeVisible()

    // Generate a test code independently of the shared local email template.
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const generated = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    if (generated.error) throw generated.error
    const code = generated.data.properties.email_otp
    await codeInput.fill(code === '000000' ? '111111' : '000000')
    await page.getByLabel('我了解这会删除双方的共同数据。').check()
    await page.getByRole('button', { name: '永久删除账户' }).click()
    await expect(page.getByRole('alert')).toContainText('删除未完成')
    await expect.poll(() => findTestUser(admin, email)).toBe(userId)
    await codeInput.fill(code)
    await page.getByRole('button', { name: '永久删除账户' }).click()
    await expect(page).toHaveURL(/\/account\/sign-in$/)
    await expect(page.getByRole('status')).toContainText('账户已删除。')
    await expect.poll(() => findTestUser(admin, email)).toBeUndefined()
    await page.goto('/account')
    await expect(page).toHaveURL(/\/account\/sign-in$/)
    userId = undefined
  } catch (error) {
    errors.push(error)
  } finally {
    try {
      if (!userId) userId = await findTestUser(admin, email)
      if (userId) await deleteTestUser(admin, userId)
    } catch (error) {
      errors.push(error)
    }
    const { error } = await admin.rpc('manage_beta_signup_allowlist', {
      candidate_email: email,
      allow_signup: false,
    })
    if (error) errors.push(error)
  }
  if (errors.length)
    throw new AggregateError(errors, 'Local browser test failed')
})
