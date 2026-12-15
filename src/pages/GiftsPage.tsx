import { WorkspaceLoadState } from '../components/WorkspaceLoadState'
import { useEffect, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import {
  acceptLoveGift,
  acknowledgeLoveGift,
  cancelLoveGift,
  createLoveGiftRequest,
  expireLoveGifts,
  getLoveGiftBudgetSummary,
  markLoveGiftPaid,
  rejectLoveGift,
  setLoveGiftMonthlyBudget,
  type GiftBudgetSummary,
  type LoveGiftRequest,
} from '../features/gifts/giftService'
import { useGifts } from '../features/gifts/useGifts'

export function GiftsPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('gifts.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('gifts.title')}</h1>
        <p>{t('gifts.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">{t('auth.signIn')}</Link>
      </section>
    )
  }
  return <GiftsWorkspace client={client} userId={session.user.id} />
}

function GiftsWorkspace({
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
  const giftsQuery = useGifts(client, userId, couple?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [budget, setBudget] = useState<GiftBudgetSummary | null>(null)

  useEffect(() => {
    if (!couple?.id) return
    let active = true
    void getLoveGiftBudgetSummary(client)
      .then(value => { if (active) setBudget(value) })
      .catch(() => { if (active) setBudget(null) })
    return () => { active = false }
  }, [client, couple?.id])

  useEffect(() => {
    if (!couple?.id) return
    void expireLoveGifts(client)
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ['love-gifts', userId, couple.id],
        })
      })
      .catch(() => undefined)
  }, [client, couple?.id, queryClient, userId])

  const retryCoupleQuery = coupleQuery.refetch
  const retryGiftsQuery = giftsQuery.refetch
  if (coupleQuery.isError || coupleQuery.isPaused) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:gifts:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (coupleQuery.isPending) return <WorkspaceLoadState key="couple" pending={true} message={t('couple.error')} code="LOVEOS_DATA:gifts:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!coupleQuery.data) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:gifts:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('gifts.title')}</h1>
        <p>{t('gifts.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">{t('couple.open')}</Link>
      </section>
    )
  }
  const workspaceCoupleId = couple.id
  if (giftsQuery.isError || giftsQuery.isPaused) return <WorkspaceLoadState key="feature" pending={false} message={t('gifts.loadError')} code="LOVEOS_DATA:gifts:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-gifts', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryGiftsQuery()])) }} />
  if (giftsQuery.isPending) return <WorkspaceLoadState key="feature" pending={true} message={t('gifts.loadError')} code="LOVEOS_DATA:gifts:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-gifts', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryGiftsQuery()])) }} />
  if (!giftsQuery.data) return <WorkspaceLoadState key="feature" pending={false} message={t('gifts.loadError')} code="LOVEOS_DATA:gifts:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-gifts', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryGiftsQuery()])) }} />
  const activeCouple = couple
  const gifts = giftsQuery.data ?? []

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ['love-gifts', userId, activeCouple.id],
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
      setError(t('gifts.actionError'))
    } finally {
      setBusy(false)
    }
  }

  async function submitGift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const ringgit = Number(form.get('amount'))
    const purpose = String(form.get('purpose') ?? '')
    const message = String(form.get('message') ?? '')
    const payerUserId = String(form.get('payer') ?? '')
    if (!Number.isFinite(ringgit) || ringgit < 1 || ringgit > 5000) {
      setError(t('gifts.actionError'))
      return
    }
    await runAction(
      async () => {
        await createLoveGiftRequest(
          client,
          payerUserId,
          activeCouple.partner_user_id,
          Math.round(ringgit * 100),
          purpose,
          message,
          crypto.randomUUID(),
        )
        setCreating(false)
      },
      t('gifts.created'),
    )
  }

  function formatAmount(gift: LoveGiftRequest) {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: 'MYR',
    }).format(gift.amount_cents / 100)
  }

  return (
    <section className="auth-page couple-page gifts-page">
      <p className="eyebrow">LOVEOS · LOVE GIFTS</p>
      <header className="gift-page-heading">
        <div>
          <h1>{t('gifts.title')}</h1>
          <p className="page-intro">{t('gifts.intro')}</p>
        </div>
        <button
          className="auth-submit"
          disabled={busy}
          onClick={() => setCreating((current) => !current)}
          type="button"
        >
          {t(creating ? 'gifts.cancel' : 'gifts.create')}
        </button>
      </header>
      <p className="gift-disclaimer">{t('gifts.disclaimer')}</p>
      {budget && (
        <section className="gift-budget settings-card">
          <div>
            <span>{t('gifts.monthlyBudget')}</span>
            <strong>RM {(budget.monthly_limit_cents / 100).toFixed(2)}</strong>
          </div>
          <div>
            <span>{t('gifts.monthSpent')}</span>
            <strong>RM {(Number(budget.month_spent_cents) / 100).toFixed(2)}</strong>
          </div>
          {budget.warning && <p role="status">{t('gifts.budgetWarning')}</p>}
          <label>
            {t('gifts.setBudget')}
            <input
              type="number"
              min="0"
              max="50000"
              step="1"
              defaultValue={(budget.monthly_limit_cents / 100).toFixed(0)}
              onBlur={(event) => {
                const ringgit = Number(event.target.value)
                if (!Number.isFinite(ringgit) || ringgit < 0) return
                void runAction(
                  () => setLoveGiftMonthlyBudget(client, Math.round(ringgit * 100)),
                  t('gifts.budgetSaved'),
                ).finally(() => {
                  void getLoveGiftBudgetSummary(client).then(setBudget)
                })
              }}
            />
          </label>
        </section>
      )}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="wallet-success" role="status">{success}</p>}
      {creating && (
        <form className="settings-card gift-form" onSubmit={(event) => void submitGift(event)}>
          <label>
            {t('gifts.amount')}
            <input name="amount" type="number" min="1" max="5000" step="1" required />
          </label>
          <label>
            {t('gifts.payer')}
            <select name="payer" defaultValue={userId}>
              <option value={userId}>{t('gifts.me')}</option>
              <option value={activeCouple.partner_user_id}>{t('gifts.partner')}</option>
            </select>
          </label>
          <label>
            {t('gifts.purpose')}
            <input name="purpose" required maxLength={120} />
          </label>
          <label>
            {t('gifts.message')}
            <textarea name="message" maxLength={1000} rows={3} />
          </label>
          <button className="auth-submit" disabled={busy} type="submit">
            {t('gifts.create')}
          </button>
        </form>
      )}
      {gifts.length === 0 ? (
        <p className="settings-card reward-empty">{t('gifts.empty')}</p>
      ) : (
        <div className="gift-list">
          {gifts.map((gift) => (
            <article className="settings-card couple-card gift-card" key={gift.id}>
              <header>
                <div>
                  <span className="phase-pill">{t(`gifts.states.${gift.state}`)}</span>
                  <h2>{gift.purpose}</h2>
                </div>
                <strong>{formatAmount(gift)}</strong>
              </header>
              {gift.message && <p>{gift.message}</p>}
              <div className="gift-card-actions">
                {gift.recipient_user_id === userId && gift.state === 'requested' && (
                  <>
                    <button
                      className="auth-submit"
                      disabled={busy}
                      onClick={() => void runAction(
                        () => acceptLoveGift(client, gift.id),
                        t('gifts.accepted'),
                      )}
                      type="button"
                    >
                      {t('gifts.accept')}
                    </button>
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => void runAction(
                        () => rejectLoveGift(client, gift.id),
                        t('gifts.rejected'),
                      )}
                      type="button"
                    >
                      {t('gifts.reject')}
                    </button>
                  </>
                )}
                {gift.requester_user_id === userId &&
                  ['requested', 'accepted'].includes(gift.state) && (
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => void runAction(
                        () => cancelLoveGift(client, gift.id),
                        t('gifts.cancelled'),
                      )}
                      type="button"
                    >
                      {t('gifts.cancel')}
                    </button>
                  )}
                {gift.payer_user_id === userId && gift.state === 'accepted' && (
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => void runAction(
                      () => markLoveGiftPaid(client, gift.id),
                      t('gifts.markedPaid'),
                    )}
                    type="button"
                  >
                    {t('gifts.markPaid')}
                  </button>
                )}
                {gift.recipient_user_id === userId &&
                  gift.state === 'sender_marked_paid' && (
                    <button
                      className="auth-submit"
                      disabled={busy}
                      onClick={() => void runAction(
                        () => acknowledgeLoveGift(client, gift.id),
                        t('gifts.acknowledged'),
                      )}
                      type="button"
                    >
                      {t('gifts.acknowledge')}
                    </button>
                  )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
