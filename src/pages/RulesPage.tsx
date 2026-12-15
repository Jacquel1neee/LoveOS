import { WorkspaceLoadState } from '../components/WorkspaceLoadState'
import { useEffect, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import {
  amendLoveAgreement,
  decideLoveAgreement,
  expireLoveAgreements,
  submitLoveAgreement,
  suspendLoveAgreement,
  removeLoveAgreementRule,
  updateLoveAgreementRule,
  createLoveAgreement,
  type AgreementRuleInput,
  type AgreementTemplate,
  type LoveAgreement,
} from '../features/rules/ruleService'
import { useRules } from '../features/rules/useRules'

export function RulesPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('rules.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('rules.title')}</h1>
        <p>{t('rules.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">{t('auth.signIn')}</Link>
      </section>
    )
  }
  return <RulesWorkspace client={client} userId={session.user.id} />
}

function RulesWorkspace({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const rulesQuery = useRules(client, userId, couple?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([])
  const [customRules, setCustomRules] = useState<AgreementRuleInput[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (!couple?.id) return
    void expireLoveAgreements(client)
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ['love-rules', userId, couple.id],
        })
      })
      .catch(() => undefined)
  }, [client, couple?.id, queryClient, userId])

  const retryCoupleQuery = coupleQuery.refetch
  const retryRulesQuery = rulesQuery.refetch
  if (coupleQuery.isError || coupleQuery.isPaused) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:rules:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (coupleQuery.isPending) return <WorkspaceLoadState key="couple" pending={true} message={t('couple.error')} code="LOVEOS_DATA:rules:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!coupleQuery.data) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:rules:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('rules.title')}</h1>
        <p>{t('rules.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">{t('couple.open')}</Link>
      </section>
    )
  }
  const workspaceCoupleId = couple.id
  if (rulesQuery.isError || rulesQuery.isPaused) return <WorkspaceLoadState key="feature" pending={false} message={t('rules.loadError')} code="LOVEOS_DATA:rules:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-rules', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryRulesQuery()])) }} />
  if (rulesQuery.isPending) return <WorkspaceLoadState key="feature" pending={true} message={t('rules.loadError')} code="LOVEOS_DATA:rules:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-rules', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryRulesQuery()])) }} />
  if (!rulesQuery.data) return <WorkspaceLoadState key="feature" pending={false} message={t('rules.loadError')} code="LOVEOS_DATA:rules:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-rules', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryRulesQuery()])) }} />

  const activeCouple = couple
  const workspace = rulesQuery.data
  if (!workspace) return <p role="alert">{t('rules.loadError')}</p>

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ['love-rules', userId, activeCouple.id],
    })
  }

  async function runAction(action: () => Promise<void>, message: string) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await action()
      await refresh()
      setSuccess(message)
    } catch {
      setError(t('rules.actionError'))
    } finally {
      setBusy(false)
    }
  }

  function templateName(template: AgreementTemplate) {
    const lang = i18n.resolvedLanguage ?? i18n.language
    return template.name_i18n[lang] ?? template.name_i18n.en
  }

  function templateDescription(template: AgreementTemplate) {
    const lang = i18n.resolvedLanguage ?? i18n.language
    return template.description_i18n[lang] ?? template.description_i18n.en
  }

  function toggleTemplate(template: AgreementTemplate) {
    setSelectedTemplates((current) =>
      current.includes(template.id)
        ? current.filter((id) => id !== template.id)
        : [...current, template.id],
    )
  }

  async function createAgreement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') ?? '')
    const description = String(form.get('description') ?? '')
    const effectiveDate = String(form.get('effectiveDate') ?? '') || null
    const expirationDate = String(form.get('expirationDate') ?? '') || null
    const dailyLimit = Number(form.get('dailyLimit') ?? 0)
    const weeklyLimit = Number(form.get('weeklyLimit') ?? 0)
    const monthlyLimit = Number(form.get('monthlyLimit') ?? 0)
    const maximumEvent = Number(form.get('maximumEvent') ?? 0)

    const templateRules: AgreementRuleInput[] = workspace.templates
      .filter((template) => selectedTemplates.includes(template.id))
      .map((template) => ({
        templateId: template.id,
        category: template.category,
        name: templateName(template),
        description: templateDescription(template),
        applicableParticipants: ['both'],
        deductionLc: template.deduction_lc,
        challengeRecommendation: template.challenge_recommendation,
        severity: template.severity,
      }))
    const rules = [...templateRules, ...customRules]
    if (rules.length === 0) {
      setError(t('rules.noRules'))
      return
    }
    await runAction(
      async () => {
        await createLoveAgreement(client, {
          title,
          description,
          effectiveDate,
          expirationDate,
          dailyLimit,
          weeklyLimit,
          monthlyLimit,
          maximumEvent,
          rules,
        })
        setCreating(false)
        setSelectedTemplates([])
        setCustomRules([])
      },
      t('rules.created'),
    )
  }

  function addCustomRule() {
    setCustomRules((current) => [
      ...current,
      {
        category: 'custom',
        name: '',
        description: '',
        applicableParticipants: ['both'],
        deductionLc: 0,
        challengeRecommendation: '',
        severity: 'custom',
      },
    ])
  }

  function updateCustomRule(index: number, field: keyof AgreementRuleInput, value: unknown) {
    setCustomRules((current) =>
      current.map((rule, currentIndex) =>
        currentIndex === index ? { ...rule, [field]: value } : rule,
      ),
    )
  }

  async function amendAgreement(agreement: LoveAgreement) {
    await runAction(
      () =>
        amendLoveAgreement(client, agreement.id, {
          title: agreement.title,
          description: agreement.description,
          effectiveDate: agreement.effective_date,
          expirationDate: agreement.expiration_date,
          dailyLimit: agreement.daily_deduction_limit,
          weeklyLimit: agreement.weekly_deduction_limit,
          monthlyLimit: agreement.monthly_deduction_limit,
          maximumEvent: agreement.maximum_deduction_per_event,
        }).then(() => undefined),
      t('rules.amended'),
    )
  }

  return (
    <section className="auth-page couple-page rules-page">
      <p className="eyebrow">LOVEOS · LOVE RULES</p>
      <header className="rules-heading">
        <div>
          <h1>{t('rules.title')}</h1>
          <p className="page-intro">{t('rules.intro')}</p>
        </div>
        <button
          className="auth-submit"
          disabled={busy}
          onClick={() => setCreating((current) => !current)}
          type="button"
        >
          {t(creating ? 'rules.cancel' : 'rules.create')}
        </button>
      </header>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="wallet-success" role="status">{success}</p>}

      {creating && (
        <form className="settings-card rules-create-form" onSubmit={(event) => void createAgreement(event)}>
          <h2>{t('rules.createAgreement')}</h2>
          <div className="rules-form-grid">
            <label>
              {t('rules.agreementTitle')}
              <input name="title" required maxLength={120} />
            </label>
            <label>
              {t('rules.description')}
              <textarea name="description" maxLength={2000} rows={3} />
            </label>
            <label>
              {t('rules.effectiveDate')}
              <input name="effectiveDate" type="date" />
            </label>
            <label>
              {t('rules.expirationDate')}
              <input name="expirationDate" type="date" />
            </label>
            {(['dailyLimit','weeklyLimit','monthlyLimit','maximumEvent'] as const).map((field) => (
              <label key={field}>
                {t(`rules.${field}`)}
                <input
                  name={field}
                  type="number"
                  min="0"
                  max={field === 'maximumEvent' ? '10000' : '100000'}
                  step="1"
                  defaultValue={field === 'maximumEvent' ? '10000' : '0'}
                />
              </label>
            ))}
          </div>
          <section className="rules-template-picker">
            <div className="rules-section-heading">
              <h3>{t('rules.templates')}</h3>
              <button className="secondary-button" type="button" onClick={addCustomRule}>
                {t('rules.addCustomRule')}
              </button>
            </div>
            <div className="rules-template-grid">
              {workspace.templates.map((template) => (
                <label className="rules-template-card" key={template.id}>
                  <input
                    type="checkbox"
                    checked={selectedTemplates.includes(template.id)}
                    onChange={() => toggleTemplate(template)}
                  />
                  <span>
                    <strong>{templateName(template)}</strong>
                    <small>{templateDescription(template)}</small>
                    <small>{t(`rules.categories.${template.category}`)} · -{template.deduction_lc} LC</small>
                  </span>
                </label>
              ))}
            </div>
          </section>
          {customRules.length > 0 && (
            <section className="rules-custom-list">
              <h3>{t('rules.customRules')}</h3>
              {customRules.map((rule, index) => (
                <div className="rules-custom-row" key={index}>
                  <input
                    aria-label={t('rules.ruleName')}
                    value={rule.name}
                    maxLength={120}
                    onChange={(event) => updateCustomRule(index, 'name', event.target.value)}
                  />
                  <input
                    aria-label={t('rules.deductionLc')}
                    type="number"
                    min="0"
                    max="10000"
                    value={rule.deductionLc}
                    onChange={(event) =>
                      updateCustomRule(index, 'deductionLc', Number(event.target.value))
                    }
                  />
                  <textarea
                    aria-label={t('rules.ruleDescription')}
                    value={rule.description}
                    maxLength={2000}
                    onChange={(event) =>
                      updateCustomRule(index, 'description', event.target.value)
                    }
                  />
                </div>
              ))}
            </section>
          )}
          <button className="auth-submit" disabled={busy} type="submit">
            {t('rules.saveDraft')}
          </button>
        </form>
      )}

      {workspace.agreements.length === 0 ? (
        <p className="settings-card reward-empty">{t('rules.noAgreement')}</p>
      ) : (
        <div className="rules-agreement-list">
          {workspace.agreements.map((agreement) => {
            const rulesForAgreement = workspace.rules.filter(
              (rule) => rule.agreement_id === agreement.id,
            )
            const approvals = workspace.approvals.filter(
              (approval) => approval.agreement_id === agreement.id,
            )
            const canDecide =
              agreement.status === 'pending_approval' &&
              agreement.creator_user_id !== userId
            return (
              <article className="settings-card couple-card rules-agreement-card" key={agreement.id}>
                <header className="rules-agreement-heading">
                  <div>
                    <span className="phase-pill">{t(`rules.statuses.${agreement.status}`)}</span>
                    <h2>{agreement.title}</h2>
                    <p>{t('rules.version', { version: agreement.version })}</p>
                  </div>
                </header>
                {agreement.description && <p>{agreement.description}</p>}
                <div className="rules-limits">
                  <span>{t('rules.dailyLimit')}: {agreement.daily_deduction_limit} LC</span>
                  <span>{t('rules.weeklyLimit')}: {agreement.weekly_deduction_limit} LC</span>
                  <span>{t('rules.monthlyLimit')}: {agreement.monthly_deduction_limit} LC</span>
                  <span>{t('rules.maximumEvent')}: {agreement.maximum_deduction_per_event} LC</span>
                </div>
                <div className="rules-approval-list">
                  {t('rules.approvals')}: {approvals.length}/{2}
                </div>
                {agreement.status === 'draft' && (
                  <ul className="rules-active-list">
                    {rulesForAgreement.map((rule) => (
                      <li key={rule.id}>
                        <strong>{rule.name}</strong>
                        <span>-{rule.deduction_lc} LC</span>
                        <button
                          className="text-link"
                          disabled={busy}
                          onClick={() => {
                            const name = window.prompt(t('rules.ruleName'), rule.name)
                            if (name === null) return
                            const deduction = window.prompt(
                              t('rules.deductionLc'),
                              String(rule.deduction_lc),
                            )
                            if (deduction === null) return
                            void runAction(
                              () =>
                                updateLoveAgreementRule(
                                  client,
                                  rule.id,
                                  name,
                                  rule.description,
                                  Number(deduction),
                                  rule.challenge_recommendation,
                                ),
                              t('rules.ruleUpdated'),
                            )
                          }}
                          type="button"
                        >
                          {t('rules.edit')}
                        </button>
                        <button
                          className="text-link"
                          disabled={busy}
                          onClick={() => void runAction(
                            () => removeLoveAgreementRule(client, rule.id),
                            t('rules.ruleRemoved'),
                          )}
                          type="button"
                        >
                          {t('rules.remove')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {agreement.status === 'active' && (
                  <ul className="rules-active-list">
                    {rulesForAgreement.map((rule) => (
                      <li key={rule.id}>
                        <strong>{rule.name}</strong>
                        <span>-{rule.deduction_lc} LC · {t(`rules.categories.${rule.category}`)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="rules-card-actions">
                  {agreement.status === 'draft' && agreement.creator_user_id === userId && (
                    <button
                      className="auth-submit"
                      disabled={busy}
                      onClick={() => void runAction(
                        () => submitLoveAgreement(client, agreement.id),
                        t('rules.submitted'),
                      )}
                      type="button"
                    >
                      {t('rules.submit')}
                    </button>
                  )}
                  {canDecide && (
                    <>
                      <button
                        className="auth-submit"
                        disabled={busy}
                        onClick={() => void runAction(
                          () => decideLoveAgreement(client, agreement.id, true),
                          t('rules.approved'),
                        )}
                        type="button"
                      >
                        {t('rules.approve')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void runAction(
                          () => decideLoveAgreement(client, agreement.id, false),
                          t('rules.rejected'),
                        )}
                        type="button"
                      >
                        {t('rules.reject')}
                      </button>
                    </>
                  )}
                  {agreement.status === 'active' && (
                    <>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void amendAgreement(agreement)}
                        type="button"
                      >
                        {t('rules.amend')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void runAction(
                          () => suspendLoveAgreement(client, agreement.id),
                          t('rules.suspended'),
                        )}
                        type="button"
                      >
                        {t('rules.suspend')}
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
