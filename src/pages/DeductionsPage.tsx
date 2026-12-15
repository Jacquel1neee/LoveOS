import { WorkspaceLoadState } from '../components/WorkspaceLoadState'
import { useEffect, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import { useRules } from '../features/rules/useRules'
import {
  cancelLoveViolation,
  confirmLoveViolationDeduction,
  createLoveViolationReport,
  disputeLoveViolation,
  expireLoveViolationReports,
  rejectLoveViolation,
  reverseLoveViolationDeduction,
  submitLoveViolationExplanation,
} from '../features/deductions/deductionService'
import { useDeductions } from '../features/deductions/useDeductions'

export function DeductionsPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('deductions.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('deductions.title')}</h1>
        <p>{t('deductions.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">{t('auth.signIn')}</Link>
      </section>
    )
  }
  return <DeductionsWorkspace client={client} userId={session.user.id} />
}

function DeductionsWorkspace({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const rulesQuery = useRules(client, userId, couple?.id ?? null)
  const deductionsQuery = useDeductions(client, userId, couple?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [textId, setTextId] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [textMode, setTextMode] = useState<'explanation' | 'appeal'>('explanation')

  useEffect(() => {
    if (!couple?.id) return
    void expireLoveViolationReports(client)
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ['love-deductions', userId, couple.id],
        })
      })
      .catch(() => undefined)
  }, [client, couple?.id, queryClient, userId])

  const retryCoupleQuery = coupleQuery.refetch
  const retryRulesQuery = rulesQuery.refetch
  const retryDeductionsQuery = deductionsQuery.refetch
  if (coupleQuery.isError || coupleQuery.isPaused) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:deductions:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (coupleQuery.isPending) return <WorkspaceLoadState key="couple" pending={true} message={t('couple.error')} code="LOVEOS_DATA:deductions:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!coupleQuery.data) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:deductions:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('deductions.title')}</h1>
        <p>{t('deductions.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">{t('couple.open')}</Link>
      </section>
    )
  }
  const workspaceCoupleId = couple.id
  if (rulesQuery.isError || rulesQuery.isPaused || deductionsQuery.isError || deductionsQuery.isPaused) return <WorkspaceLoadState key="feature" pending={false} message={t('deductions.loadError')} code="LOVEOS_DATA:deductions:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-rules', userId, workspaceCoupleId], exact: true }), queryClient.cancelQueries({ queryKey: ['love-deductions', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryRulesQuery(), retryDeductionsQuery()])) }} />
  if (rulesQuery.isPending || deductionsQuery.isPending) return <WorkspaceLoadState key="feature" pending={true} message={t('deductions.loadError')} code="LOVEOS_DATA:deductions:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-rules', userId, workspaceCoupleId], exact: true }), queryClient.cancelQueries({ queryKey: ['love-deductions', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryRulesQuery(), retryDeductionsQuery()])) }} />
  if (!rulesQuery.data || !deductionsQuery.data) return <WorkspaceLoadState key="feature" pending={false} message={t('deductions.loadError')} code="LOVEOS_DATA:deductions:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-rules', userId, workspaceCoupleId], exact: true }), queryClient.cancelQueries({ queryKey: ['love-deductions', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryRulesQuery(), retryDeductionsQuery()])) }} />

  const activeCouple = couple
  const workspace = rulesQuery.data
  const deductions = deductionsQuery.data
  if (!workspace || !deductions) return <p role="alert">{t('deductions.loadError')}</p>
  const activeAgreement = workspace.agreements.find((agreement) => agreement.status === 'active')
  const activeRules = activeAgreement
    ? workspace.rules.filter(
        (rule) => rule.agreement_id === activeAgreement.id && rule.status === 'active',
      )
    : []

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ['love-deductions', userId, activeCouple.id],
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
    } catch (cause) {
      const message =
        typeof cause === 'object' && cause !== null && 'message' in cause
          ? String((cause as { message: unknown }).message)
          : t('deductions.actionError')
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeAgreement) return
    const form = new FormData(event.currentTarget)
    const ruleId = String(form.get('ruleId') ?? '')
    const eventDate = String(form.get('eventDate') ?? '')
    const description = String(form.get('description') ?? '')
    const amount = Number(form.get('amount') ?? 0)
    await runAction(
      () =>
        createLoveViolationReport(
          client,
          activeAgreement.id,
          ruleId,
          activeCouple.partner_user_id,
          eventDate,
          description,
          amount,
        ).then(() => undefined),
      t('deductions.reported'),
    )
    setCreating(false)
  }

  return (
    <section className="auth-page couple-page deductions-page">
      <p className="eyebrow">LOVEOS · LOVE DEDUCTIONS</p>
      <header className="deductions-heading">
        <div>
          <h1>{t('deductions.title')}</h1>
          <p className="page-intro">{t('deductions.intro')}</p>
        </div>
        {activeAgreement && activeRules.length > 0 && (
          <button
            className="auth-submit"
            disabled={busy}
            onClick={() => setCreating((current) => !current)}
            type="button"
          >
            {t(creating ? 'deductions.cancel' : 'deductions.report')}
          </button>
        )}
      </header>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="wallet-success" role="status">{success}</p>}
      {!activeAgreement && (
        <p className="settings-card reward-empty">{t('deductions.noAgreement')}</p>
      )}
      {creating && activeAgreement && (
        <form className="settings-card deductions-form" onSubmit={(event) => void submitReport(event)}>
          <label>
            {t('deductions.rule')}
            <select name="ruleId" required>
              {activeRules.map((rule) => (
                <option value={rule.id} key={rule.id}>
                  {rule.name} (-{rule.deduction_lc} LC)
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('deductions.eventDate')}
            <input name="eventDate" type="date" required />
          </label>
          <label>
            {t('deductions.description')}
            <textarea name="description" required maxLength={2000} rows={3} />
          </label>
          <label>
            {t('deductions.proposedAmount')}
            <input name="amount" type="number" min="0" max="10000" step="1" required />
          </label>
          <button className="auth-submit" disabled={busy} type="submit">
            {t('deductions.report')}
          </button>
        </form>
      )}
      {deductions.reports.length === 0 ? (
        <p className="settings-card reward-empty">{t('deductions.empty')}</p>
      ) : (
        <div className="deduction-list">
          {deductions.reports.map((report) => {
            const incoming = report.reported_user_id === userId
            const pendingText = textId === report.id
            return (
              <article className="settings-card couple-card deduction-card" key={report.id}>
                <header>
                  <div>
                    <span className="phase-pill">{t(`deductions.states.${report.state}`)}</span>
                    <h2>{t('deductions.reportTitle', { date: report.event_date })}</h2>
                  </div>
                  <strong>-{report.final_deduction_lc ?? report.proposed_deduction_lc} LC</strong>
                </header>
                <p>{report.description}</p>
                {report.explanation && <p>{t('deductions.explanation')}: {report.explanation}</p>}
                {report.appeal_text && <p>{t('deductions.appeal')}: {report.appeal_text}</p>}
                <p className="deduction-pending-note">
                  {report.state === 'deducted'
                    ? t('deductions.settled')
                    : t('deductions.notSettled')}
                </p>
                <div className="deduction-card-actions">
                  {incoming && ['awaiting_response','explanation_submitted','disputed','appeal_submitted'].includes(report.state) && (
                    <>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => {
                          setTextId(report.id)
                          setText('')
                          setTextMode('explanation')
                        }}
                        type="button"
                      >
                        {t('deductions.explain')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void runAction(
                          () => rejectLoveViolation(client, report.id),
                          t('deductions.rejected'),
                        )}
                        type="button"
                      >
                        {t('deductions.reject')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => {
                          setTextId(report.id)
                          setText('')
                            setTextMode('appeal')
                        }}
                        type="button"
                      >
                        {t('deductions.appeal')}
                      </button>
                    </>
                  )}
                  {pendingText && (
                    <form
                      className="deduction-text-form"
                      onSubmit={(event) => {
                        event.preventDefault()
                        const useAppeal = textMode === 'appeal'
                        void runAction(
                          () =>
                            useAppeal
                              ? disputeLoveViolation(client, report.id, text)
                              : submitLoveViolationExplanation(client, report.id, text),
                          t(useAppeal ? 'deductions.appealed' : 'deductions.explained'),
                        ).finally(() => {
                          setTextId(null)
                          setText('')
                        })
                      }}
                    >
                      <textarea
                        required
                        maxLength={2000}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                      />
                      <button className="auth-submit" disabled={busy} type="submit">
                        {t('deductions.saveText')}
                      </button>
                    </form>
                  )}
                  {['awaiting_response','explanation_submitted','disputed','appeal_submitted','confirmed'].includes(report.state) && (
                    <button
                      className="auth-submit"
                      disabled={busy}
                      onClick={() => void runAction(
                        () =>
                          confirmLoveViolationDeduction(
                            client,
                            report.id,
                            report.final_deduction_lc ?? report.proposed_deduction_lc,
                          ),
                        t('deductions.confirmed'),
                      )}
                      type="button"
                    >
                      {t('deductions.confirmDeduction')}
                    </button>
                  )}
                  {['awaiting_response','explanation_submitted','disputed','appeal_submitted'].includes(report.state) && (
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => void runAction(
                        () => cancelLoveViolation(client, report.id),
                        t('deductions.cancelled'),
                      )}
                      type="button"
                    >
                      {t('deductions.cancel')}
                    </button>
                  )}
                  {report.state === 'deducted' && (
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => void runAction(
                        () => reverseLoveViolationDeduction(client, report.id),
                        t('deductions.reversed'),
                      )}
                      type="button"
                    >
                      {t('deductions.reverse')}
                    </button>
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
