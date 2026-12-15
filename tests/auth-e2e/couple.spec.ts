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
  expect(code).toMatch(/^(?:[0-9a-fA-F]{64}|[a-zA-Z0-9]{6})$/)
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
  test.setTimeout(120_000)
  const localKeys = keys()
  const admin = createClient(localUrl, localKeys.service, {
    auth: { persistSession: false },
  })
  const users: { id: string; email: string }[] = []
  const allowedEmails: string[] = []
  const contexts: BrowserContext[] = []
  const pages: Page[] = []
  const errors: unknown[] = []
  let missionId: string
  const reportIds: string[] = []
  try {
    for (let index = 0; index < 4; index++) {
      const email = `loveos-couple-${randomUUID()}@example.test`
      const { error: allowlistError } = await admin.rpc(
        'manage_beta_signup_allowlist',
        { candidate_email: email, allow_signup: true },
      )
      if (allowlistError) throw allowlistError
      allowedEmails.push(email)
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
    await pages[0].goto('/couple/settings')
    await pages[0].getByLabel('情侣空间名称').fill('Rose House')
    await pages[0].getByLabel('关系开始日期').fill('2020-02-29')
    await pages[0].getByLabel('纪念日').fill('2000-02-29')
    await pages[0].getByLabel('你对伴侣的昵称').fill('My Rose')
    await pages[0].getByRole('button', { name: '保存设置' }).click()
    await expect(pages[0].getByRole('status')).toContainText('共同设置已保存')
    await pages[1].goto('/couple/settings')
    await expect(pages[1].getByLabel('情侣空间名称')).toHaveValue('Rose House')
    await expect(pages[1].getByLabel('你对伴侣的昵称')).toHaveValue('')
    await pages[2].goto('/couple/settings')
    await expect(pages[2].getByLabel('情侣空间名称')).toHaveValue('Our space')

    await pages[0].goto('/couple/modes')
    await pages[0]
      .locator('label')
      .filter({ hasText: '任务情侣' })
      .getByRole('checkbox')
      .check()
    await pages[0]
      .locator('label')
      .filter({ hasText: '公主模式' })
      .getByRole('checkbox')
      .check()
    await pages[0]
      .getByLabel('选择游戏管理者')
      .selectOption({ label: 'Partner 2' })
    await pages[0].getByRole('button', { name: '提议更改' }).click()
    await pages[1].goto('/couple/modes')
    await expect(pages[1].getByText('Partner 1 提议更改模式')).toBeVisible()
    await pages[1].getByRole('button', { name: '接受' }).click()
    await pages[0].reload()
    await expect(
      pages[0].locator('.mode-picker .mode-badges').getByText('公主模式', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(
      pages[0].locator('.mode-picker .mode-badges').getByText('任务情侣', {
        exact: true,
      }),
    ).toBeVisible()
    await pages[1].reload()
    await expect(
      pages[1].locator('.mode-picker .mode-badges').getByText('公主模式', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(
      pages[1].locator('.mode-picker .mode-badges').getByText('任务情侣', {
        exact: true,
      }),
    ).toBeVisible()

    await pages[0].goto('/repair')
    await pages[0].getByRole('button', { name: '发起修复' }).click()
    await pages[0].getByLabel('修复主题').fill('Communication reset')
    await pages[0].getByLabel('修复主题').fill('沟通修复')
    await pages[0].getByLabel('想说的话').fill('I want to listen calmly.')
    await pages[0].getByRole('button', { name: '发送邀请' }).click()
    await expect(pages[0].getByText('沟通修复', { exact: true })).toBeVisible()
    await pages[1].goto('/repair')
    const repairCard = pages[1]
      .locator('.repair-session-card')
      .filter({ hasText: '沟通修复' })
    await repairCard.getByRole('button', { name: '接受' }).click()
    await repairCard.getByRole('button', { name: '写私密或共享的观点' }).click()
    await repairCard
      .getByLabel('发生了什么')
      .fill('We misunderstood a shared plan.')
    await repairCard.getByLabel('我的感受').fill('I felt unheard.')
    await repairCard.getByRole('button', { name: '保存观点' }).click()
    await pages[0].goto('/repair')
    await expect(pages[0].getByText('沟通修复', { exact: true })).toBeVisible()
    const partnerOneRepair = pages[0]
      .locator('.repair-session-card')
      .filter({ hasText: '沟通修复' })
    await partnerOneRepair.getByRole('button', { name: '创建 AI 分析请求' }).click()
    await pages[1].goto('/repair')
    await repairCard.getByRole('button', { name: '我同意处理当前共享内容' }).click()
    await pages[0].goto('/repair')
    await partnerOneRepair.getByRole('button', { name: '我同意处理当前共享内容' }).click()
    await expect(partnerOneRepair.getByText('已授权', { exact: true })).toBeVisible()
    await partnerOneRepair.getByRole('button', { name: '撤回同意' }).click()
    await expect(partnerOneRepair.getByText('同意已撤回', { exact: true })).toBeVisible()
    await partnerOneRepair.getByRole('button', { name: '创建 AI 分析请求' }).click()
    await expect(partnerOneRepair.getByText('等待双方同意', { exact: true })).toBeVisible()
    await partnerOneRepair.getByRole('button', { name: '选择修复计划' }).click()
    await partnerOneRepair
      .getByLabel('修复计划模板')
      .selectOption('communication_21')
    await partnerOneRepair.getByLabel('开始日期').fill('2026-12-10')
    await partnerOneRepair.getByRole('button', { name: '创建修复计划' }).click()
    const programCard = pages[0]
      .locator('.repair-program-card')
      .filter({ hasText: '二十一天沟通改善' })
    await expect(programCard).toBeVisible()
    await programCard.getByRole('button', { name: '批准' }).click()
    await pages[1].goto('/repair')
    const partnerTwoProgram = pages[1]
      .locator('.repair-program-card')
      .filter({ hasText: '二十一天沟通改善' })
    await expect(partnerTwoProgram).toBeVisible()
    await partnerTwoProgram.getByRole('button', { name: '批准' }).click()
    await partnerTwoProgram
      .getByRole('button', { name: '添加修复活动' })
      .click()
    await partnerTwoProgram
      .getByLabel('活动标题')
      .fill('Practice calm listening')
    await partnerTwoProgram
      .getByLabel('活动说明')
      .fill('Listen without interruption for ten minutes.')
    await partnerTwoProgram.getByRole('button', { name: '创建活动' }).click()
    const activityCard = pages[1]
      .locator('.repair-program-card')
      .filter({ hasText: 'Practice calm listening' })
    await expect(activityCard).toBeVisible()
    await activityCard.getByRole('button', { name: '批准' }).click()
    await pages[0].goto('/repair')
    const partnerOneActivity = pages[0]
      .locator('.repair-program-card')
      .filter({ hasText: 'Practice calm listening' })
    await partnerOneActivity.getByRole('button', { name: '批准' }).click()
    await pages[1].goto('/repair')
    const leadActivity = pages[1]
      .locator('.repair-program-card')
      .filter({ hasText: 'Practice calm listening' })
    await leadActivity
      .getByRole('button', { name: '创建 Love Mission' })
      .click()
    await expect(leadActivity).toBeVisible()

    await pages[0].goto('/missions')
    await expect(
      pages[0].getByRole('heading', { name: '共同任务' }),
    ).toBeVisible()
    await expect(
      pages[0].getByRole('button', { name: '创建任务' }),
    ).toHaveCount(0)
    await pages[1].goto('/missions')
    await pages[1].getByRole('button', { name: '创建任务' }).click()
    await pages[1].getByLabel('任务名称').fill('Prepare breakfast')
    await pages[1].getByLabel('基础奖励点数').fill('100')
    await pages[1].getByLabel('最高额外奖励点数').fill('50')
    await pages[1]
      .getByLabel('完成清单')
      .fill('Confirm dietary preferences first.')
    await pages[1].getByRole('button', { name: '保存草稿' }).click()
    await expect(pages[1]).toHaveURL(/\/missions\/[0-9a-f-]+$/)
    missionId = pages[1].url().split('/').at(-1) ?? ''
    await expect(
      pages[1]
        .locator('.mission-detail-heading .mission-status')
        .getByText('草稿', { exact: true }),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '发布任务' }).click()
    await expect(
      pages[1]
        .locator('.mission-detail-heading .mission-status')
        .getByText('待接受', { exact: true }),
    ).toBeVisible()

    await pages[0].goto('/missions')
    await pages[0].getByRole('link', { name: '查看任务' }).click()
    await pages[0].getByRole('button', { name: '接受任务' }).click()
    await expect(
      pages[0]
        .locator('.mission-detail-heading .mission-status')
        .getByText('已接受', { exact: true }),
    ).toBeVisible()
    await pages[0].getByRole('button', { name: '开始任务' }).click()
    await expect(
      pages[0]
        .locator('.mission-detail-heading .mission-status')
        .getByText('进行中', { exact: true }),
    ).toBeVisible()
    await pages[0].getByLabel('Confirm dietary preferences first.').check()
    await pages[0].getByLabel('完成说明').fill('Breakfast is ready.')
    await pages[0].getByRole('button', { name: '提交' }).click()
    await expect(
      pages[0]
        .locator('.mission-detail-heading .mission-status')
        .getByText('待审核', { exact: true }),
    ).toBeVisible()

    await pages[1].reload()
    await pages[1].getByLabel('反馈').fill('Please add the agreed fruit.')
    await pages[1].getByRole('button', { name: '要求修改' }).click()
    await expect(
      pages[1]
        .locator('.mission-detail-heading .mission-status')
        .getByText('需要修改', { exact: true }),
    ).toBeVisible()
    await pages[0].reload()
    await pages[0].getByLabel('完成说明').fill('Added the agreed fruit.')
    await pages[0].getByRole('button', { name: '重新提交' }).click()
    await pages[1].reload()
    await pages[1].getByLabel('质量 · 60%').fill('90')
    await pages[1].getByLabel('投入程度 · 40%').fill('100')
    await pages[1].getByLabel('额外奖励点数').fill('30')
    await pages[1].getByRole('button', { name: '认可并评分' }).click()
    await expect(
      pages[1]
        .locator('.mission-detail-heading .mission-status')
        .getByText('已审核', { exact: true }),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '标记已完成' }).click()
    await expect(
      pages[1]
        .locator('.mission-detail-heading .mission-status')
        .getByText('已完成', { exact: true }),
    ).toBeVisible()
    await pages[1].reload()
    await expect(
      pages[1]
        .locator('.mission-detail-heading .mission-status')
        .getByText('已完成', { exact: true }),
    ).toBeVisible()
    await expect(
      pages[1].getByRole('heading', { name: '任务记录' }),
    ).toBeVisible()
    await pages[0].goto('/wallet')
    await expect(
      pages[0].getByRole('heading', { name: 'Love 钱包' }),
    ).toBeVisible()
    await expect(pages[0].locator('.wallet-balance').first()).toHaveText(
      '130 LC',
    )
    await expect(
      pages[0].locator('.wallet-transaction-list').getByText('任务奖励'),
    ).toBeVisible()
    await pages[0].reload()
    await expect(pages[0].locator('.wallet-balance').first()).toHaveText(
      '130 LC',
    )

    await pages[0]
      .locator('.wallet-action-card')
      .first()
      .locator('input[type="number"]')
      .fill('25')
    await pages[0]
      .locator('.wallet-action-card')
      .first()
      .getByRole('button', { name: '赠送给伴侣' })
      .click()
    await pages[0]
      .locator('.wallet-confirm-dialog')
      .getByRole('button', { name: '确认' })
      .click()
    await expect(pages[0].locator('.wallet-balance').first()).toHaveText(
      '105 LC',
    )
    await pages[1].goto('/wallet')
    await expect(pages[1].locator('.wallet-balance').first()).toHaveText(
      '25 LC',
    )
    await expect(
      pages[1].locator('.wallet-transaction-list').getByText('收到伴侣赠送'),
    ).toBeVisible()

    await pages[0]
      .locator('.wallet-action-card')
      .nth(1)
      .locator('input[type="number"]')
      .fill('15')
    await pages[0]
      .locator('.wallet-action-card')
      .nth(1)
      .getByRole('button', { name: '存入共同钱包' })
      .click()
    await pages[0]
      .locator('.wallet-confirm-dialog')
      .getByRole('button', { name: '确认' })
      .click()
    await expect(pages[0].locator('.wallet-balance').nth(1)).toHaveText('15 LC')
    await pages[1].reload()
    await expect(pages[1].locator('.wallet-balance').nth(1)).toHaveText('15 LC')

    await pages[0]
      .locator('.wallet-action-card')
      .first()
      .locator('input[type="number"]')
      .fill('200')
    await pages[0]
      .locator('.wallet-action-card')
      .first()
      .getByRole('button', { name: '赠送给伴侣' })
      .click()
    await pages[0]
      .locator('.wallet-confirm-dialog')
      .getByRole('button', { name: '确认' })
      .click()
    await expect(pages[0].getByRole('alert')).toHaveText('可用余额不足。')
    await expect(pages[0].locator('.wallet-balance').first()).toHaveText(
      '90 LC',
    )
    await expect(pages[1].locator('.wallet-balance').nth(1)).toHaveText('15 LC')

    await pages[0].goto('/rewards')
    await expect(
      pages[0].getByRole('heading', { name: '心愿市集' }),
    ).toBeVisible()
    await expect(pages[0].locator('.reward-template-card')).toHaveCount(60)
    await expect(
      pages[0].getByRole('button', { name: '导入模板' }).first(),
    ).toBeDisabled()
    await pages[1].goto('/rewards')
    await expect(pages[1].locator('.reward-template-card')).toHaveCount(60)
    await pages[1].getByRole('button', { name: '导入模板' }).first().click()
    await expect(pages[1].getByText('模板已导入为停用草稿。')).toBeVisible()
    await pages[1].getByLabel('奖励名称').fill('约会抱抱邀请')
    await pages[1].getByRole('button', { name: '保存修改' }).click()
    const importedReward = pages[1]
      .locator('.reward-card')
      .filter({ hasText: '约会抱抱邀请' })
    await expect(importedReward).toBeVisible()
    await expect(importedReward.getByText('停用草稿')).toBeVisible()
    await expect(
      importedReward.getByRole('button', { name: '启用' }),
    ).toBeVisible()

    await pages[1].getByRole('button', { name: '创建自定义奖励' }).click()
    await pages[1].getByLabel('奖励名称').fill('共同散步邀请')
    await pages[1].getByLabel('描述').fill('一起选择时间和路线。')
    await pages[1].getByLabel('Love Coin 价格').fill('20')
    await pages[1]
      .getByLabel('同意与界限说明')
      .fill('双方都可以随时改期或拒绝。')
    await pages[1].getByRole('button', { name: '保存为停用草稿' }).click()
    await expect(
      pages[1].locator('.reward-card').filter({ hasText: '共同散步邀请' }),
    ).toBeVisible()
    const customReward = pages[1]
      .locator('.reward-card')
      .filter({ hasText: '共同散步邀请' })
    await customReward.getByRole('button', { name: '启用' }).click()
    await expect(customReward.getByText('已启用')).toBeVisible()
    pages[1].once('dialog', (dialog) => void dialog.accept())
    await customReward.getByRole('button', { name: '兑换 20 LC' }).click()
    await expect(pages[1].locator('.wallet-success')).toContainText(
      '兑换请求已创建并预留点数与库存。',
    )
    await expect(
      pages[1]
        .locator('.reward-redemption-card')
        .getByText('待处理', { exact: true }),
    ).toBeVisible()

    await pages[0].goto('/rewards')
    const incomingRequest = pages[0]
      .locator('.reward-redemption-card')
      .filter({ hasText: '共同散步邀请' })
    await expect(incomingRequest).toBeVisible()
    await incomingRequest.getByRole('button', { name: '接受' }).click()
    await expect(incomingRequest.getByText('已接受')).toBeVisible()
    await incomingRequest.getByRole('button', { name: '提交履行' }).click()
    await incomingRequest
      .getByLabel('履行说明')
      .fill('We agreed on a quiet walk together.')
    await incomingRequest.getByRole('button', { name: '提交履行' }).click()
    await expect(incomingRequest.getByText('已提交履行')).toBeVisible()

    await pages[1].goto('/rewards')
    const outgoingRequest = pages[1]
      .locator('.reward-redemption-card')
      .filter({ hasText: '共同散步邀请' })
    await expect(outgoingRequest).toBeVisible()
    await outgoingRequest.getByRole('button', { name: '确认履行' }).click()
    await expect(outgoingRequest.getByText('已完成')).toBeVisible()
    await pages[1].goto('/inventory')
    await expect(
      pages[1].getByRole('heading', { name: 'Love 库存' }),
    ).toBeVisible()
    await expect(
      pages[1].getByRole('heading', { name: '心愿邀请券' }),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '使用', exact: true }).click()
    await expect(
      pages[1].locator('.inventory-card').getByText('已使用', { exact: true }),
    ).toBeVisible()
    await pages[1].goto('/gifts')
    await expect(
      pages[1].getByRole('heading', { name: 'Love 礼物基金' }),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '创建礼物请求' }).click()
    await pages[1].getByLabel('金额（RM）').fill('10')
    await pages[1].getByLabel('用途').fill('奶茶基金')
    await pages[1].getByLabel('留言').fill('Choose a comforting drink.')
    await pages[1].getByRole('button', { name: '创建礼物请求' }).click()
    await expect(pages[1].getByText('奶茶基金', { exact: true })).toBeVisible()
    await pages[0].goto('/gifts')
    const giftCard = pages[0]
      .locator('.gift-card')
      .filter({ hasText: '奶茶基金' })
    await giftCard.getByRole('button', { name: '接受' }).click()
    await expect(giftCard.getByText('已接受', { exact: true })).toBeVisible()
    await pages[1].goto('/gifts')
    const sentGift = pages[1]
      .locator('.gift-card')
      .filter({ hasText: '奶茶基金' })
    await sentGift.getByRole('button', { name: '标记已付款' }).click()
    await expect(
      sentGift.getByText('付款人已标记付款', { exact: true }),
    ).toBeVisible()
    await pages[0].goto('/gifts')
    const receivedGift = pages[0]
      .locator('.gift-card')
      .filter({ hasText: '奶茶基金' })
    await receivedGift.getByRole('button', { name: '确认收到' }).click()
    await expect(
      receivedGift.getByText('已确认收到', { exact: true }),
    ).toBeVisible()
    await pages[1].goto('/rules')
    await expect(
      pages[1].getByRole('heading', { name: 'Love 规则' }),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '创建协议' }).click()
    await pages[1].getByLabel('协议标题').fill('我们的关系规则')
    await pages[1]
      .getByLabel('协议说明')
      .fill('这是双方自愿的游戏规则，不是强制法律合同。')
    await pages[1]
      .locator('.rules-template-card')
      .first()
      .locator('input')
      .check()
    await pages[1].getByRole('button', { name: '保存草稿' }).click()
    await expect(
      pages[1].getByText('草稿', { exact: true }).first(),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '提交审批' }).click()
    await expect(pages[1].getByText('待审批', { exact: true })).toBeVisible()
    await pages[0].goto('/rules')
    const agreementCard = pages[0]
      .locator('.rules-agreement-card')
      .filter({ hasText: '我们的关系规则' })
    await expect(agreementCard).toBeVisible()
    await agreementCard.getByRole('button', { name: '批准' }).click()
    await expect(
      agreementCard.getByText('已生效', { exact: true }),
    ).toBeVisible()
    await expect(
      agreementCard.locator('.rules-active-list li'),
    ).not.toHaveCount(0)
    await pages[1].goto('/deductions')
    await expect(
      pages[1].getByRole('heading', { name: 'Love 扣分' }),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '报告违规' }).click()
    await pages[1].getByLabel('事件日期').fill('2026-12-10')
    await pages[1]
      .getByLabel('事件说明')
      .fill('An agreed promise was not completed.')
    await pages[1].getByLabel('建议扣分').fill('10')
    await pages[1].getByRole('button', { name: '报告违规' }).click()
    await expect(pages[1].getByText('待回应', { exact: true })).toBeVisible()
    await pages[0].goto('/deductions')
    const deductionCard = pages[0].locator('.deduction-card').first()
    await deductionCard.getByRole('button', { name: '确认扣分' }).click()
    await pages[1].goto('/deductions')
    const outgoingDeduction = pages[1].locator('.deduction-card').first()
    await outgoingDeduction.getByRole('button', { name: '确认扣分' }).click()
    await expect(pages[1].getByText('已扣分', { exact: true })).toBeVisible()
    await pages[1].goto('/challenges')
    await expect(
      pages[1].getByRole('heading', { name: 'Love 挑战' }),
    ).toBeVisible()
    await pages[1].getByRole('button', { name: '创建挑战' }).click()
    await pages[1].getByLabel('挑战名称').fill('Wash the dishes')
    await pages[1]
      .getByLabel('挑战说明')
      .fill('A voluntary household challenge.')
    await pages[1].getByRole('button', { name: '创建挑战' }).click()
    await expect(pages[1].getByText('待接受', { exact: true })).toBeVisible()
    await pages[0].goto('/challenges')
    const challengeCard = pages[0]
      .locator('.challenge-card')
      .filter({ hasText: 'Wash the dishes' })
    await challengeCard.getByRole('button', { name: '接受' }).click()
    pages[0].once('dialog', (dialog) => void dialog.accept('Dishes completed.'))
    await challengeCard.getByRole('button', { name: '提交' }).click()
    await expect(
      challengeCard.getByText('待审核', { exact: true }),
    ).toBeVisible()
    await pages[1].goto('/challenges')
    const outgoingChallenge = pages[1]
      .locator('.challenge-card')
      .filter({ hasText: 'Wash the dishes' })
    await outgoingChallenge.getByRole('button', { name: '标记完成' }).click()
    await expect(
      outgoingChallenge.getByText('已完成', { exact: true }),
    ).toBeVisible()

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
    const crossCoupleWallet = await clients[0]
      .from('wallet_transactions')
      .select('id')
      .eq('couple_id', b.data[0].id)
    if (crossCoupleWallet.error) throw crossCoupleWallet.error
    expect(crossCoupleWallet.data).toHaveLength(0)

    await pages[0].goto('/couple/modes')
    await pages[1].goto('/couple/modes')

    await pages[0]
      .locator('label')
      .filter({ hasText: 'RPG 情侣' })
      .getByRole('checkbox')
      .check()
    await pages[0].getByRole('button', { name: '提议更改' }).click()
    await pages[1].getByRole('button', { name: '拒绝' }).click()
    await pages[0].reload()
    await expect(
      pages[0].locator('.mode-picker .mode-badges').getByText('公主模式', {
        exact: true,
      }),
    ).toBeVisible()

    await pages[0].getByRole('button', { name: '暂停我的参与' }).click()
    await expect(pages[0].getByText('游戏活动已暂停')).toBeVisible()
    await pages[0].getByRole('button', { name: '提议恢复我的参与' }).click()
    await pages[1].reload()
    await pages[1].getByRole('button', { name: '批准恢复' }).click()
    await pages[0].reload()
    await expect(pages[0].getByText('游戏活动未暂停')).toBeVisible()
    await pages[2].goto('/couple/modes')
    await expect(
      pages[2]
        .locator('.mode-picker .mode-badges')
        .getByText('尚未启用关系模式。'),
    ).toBeVisible()
    await pages[0].goto('/')
    await expect(pages[0].getByText('你的显示名称：Partner 1')).toBeVisible()
    await expect(pages[0].getByText('伴侣：My Rose')).toBeVisible()
    await pages[0].goto('/couple/invite')

    expect(a.data).toHaveLength(1)
    expect(b.data).toHaveLength(1)
    const cross = await clients[0]
      .from('couples')
      .select('id')
      .eq('id', b.data[0].id)
    if (cross.error) throw cross.error
    expect(cross.data).toHaveLength(0)
    const permissionA1 = await clients[0].rpc('can_perform_couple_action', {
      action: 'mission.create',
    })
    const permissionA2 = await clients[1].rpc('can_perform_couple_action', {
      action: 'mission.create',
    })
    const permissionB1 = await clients[2].rpc('can_perform_couple_action', {
      action: 'mission.create',
    })
    expect(permissionA1.data).toBe(false)
    expect(permissionA2.data).toBe(true)
    expect(permissionB1.data).toBe(false)
    const isolatedMission = await clients[2]
      .from('mission_tasks')
      .select('id')
      .eq('id', missionId)
    if (isolatedMission.error) throw isolatedMission.error
    expect(isolatedMission.data).toHaveLength(0)

    await pages[1].goto('/couple/invite')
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
    const formerMission = await clients[0]
      .from('mission_tasks')
      .select('id')
      .eq('id', missionId)
    if (formerMission.error) throw formerMission.error
    expect(formerMission.data).toHaveLength(0)
    const formerWalletTransactions = await clients[0]
      .from('wallet_transactions')
      .select('id')
      .eq('couple_id', a.data[0].id)
    if (formerWalletTransactions.error) throw formerWalletTransactions.error
    expect(formerWalletTransactions.data).toHaveLength(0)
    const formerWalletOverview = await clients[0].rpc('get_wallet_overview')
    if (formerWalletOverview.error) throw formerWalletOverview.error
    expect(formerWalletOverview.data).toHaveLength(0)
    await pages[2].goto('/couple/invite')
    await expect(
      pages[2].getByRole('heading', { name: '伴侣：Partner 4' }),
    ).toBeVisible()
    await pages[1].getByLabel('输入伴侣的邀请码').fill(usedCode)
    await pages[1].getByRole('button', { name: '查看邀请' }).click()
    await expect(pages[1].getByRole('alert')).toContainText('邀请无效')
    await pages[2].getByRole('button', { name: '屏蔽伴侣' }).click()
    await pages[2].getByRole('button', { name: '确认屏蔽并解除绑定' }).click()
    await expect(pages[2].getByText('已屏蔽并解除绑定。')).toBeVisible()
    await expect(pages[2].getByText('已屏蔽的人')).toBeVisible()
    await pages[2].getByRole('button', { name: '创建邀请码' }).click()
    const blockedCode = await pages[2]
      .getByLabel('邀请码', { exact: true })
      .inputValue()
    await pages[3].goto('/couple/invite')
    await expect(
      pages[3].getByRole('button', { name: '查看邀请' }),
    ).toBeVisible({ timeout: 12_000 })
    await pages[3].getByLabel('输入伴侣的邀请码').fill(blockedCode)
    await pages[3].getByRole('button', { name: '查看邀请' }).click()
    await expect(pages[3].getByRole('alert')).toContainText('邀请无效')
    await expect(pages[3].getByText('可举报的前伴侣')).toBeVisible()
    await pages[3].getByRole('button', { name: '举报伴侣' }).click()
    await pages[3]
      .getByLabel('举报详情')
      .fill('Synthetic former-partner report.')
    await pages[3].getByRole('button', { name: '提交举报' }).click()
    const formerReportMessage = pages[3].getByRole('status').filter({
      hasText: '举报已保存到待审核队列。',
    })
    await expect(formerReportMessage).toBeVisible()
    const formerReportId = (await formerReportMessage.innerText()).match(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
    )?.[0]
    if (!formerReportId)
      throw new Error('Former partner report reference not shown')
    reportIds.push(formerReportId)
    await pages[2].getByRole('button', { name: '举报伴侣' }).click()
    await pages[2].getByLabel('举报详情').fill('Synthetic browser test report.')
    await pages[2].getByRole('button', { name: '提交举报' }).click()
    const reportMessage = pages[2].getByRole('status').filter({
      hasText: '举报已保存到待审核队列。',
    })
    await expect(reportMessage).toBeVisible()
    const reportId = (await reportMessage.innerText()).match(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
    )?.[0]
    if (!reportId) throw new Error('Report reference not shown')
    reportIds.push(reportId)
    await pages[2].getByRole('button', { name: '解除屏蔽' }).click()
    await expect(pages[2].getByText('已解除屏蔽。')).toBeVisible()
    await pages[3].getByRole('button', { name: '查看邀请' }).click()
    await expect(pages[3].getByText('来自 Partner 3 的邀请')).toBeVisible()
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
    if (missionId) {
      const { error } = await admin
        .from('mission_tasks')
        .delete()
        .eq('id', missionId)
      if (error) errors.push(error)
    }
    for (const reportId of reportIds) {
      const { error } = await admin.rpc('delete_partner_report', {
        report_id: reportId,
      })
      if (error) errors.push(error)
    }
    for (const user of users) {
      const { error } = await admin.auth.admin.deleteUser(user.id)
      if (error) errors.push(error)
    }
    for (const email of allowedEmails) {
      const { error } = await admin.rpc('manage_beta_signup_allowlist', {
        candidate_email: email,
        allow_signup: false,
      })
      if (error) errors.push(error)
    }
  }
  if (errors.length)
    throw new AggregateError(errors, 'Couple browser flow failed')
})
