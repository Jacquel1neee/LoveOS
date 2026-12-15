import { WorkspaceLoadState } from '../components/WorkspaceLoadState'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import {
  consumeLoveInventoryItem,
  expireLoveInventory,
  type InventoryItem,
} from '../features/inventory/inventoryService'
import { useInventory } from '../features/inventory/useInventory'

export function InventoryPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('inventory.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('inventory.title')}</h1>
        <p>{t('inventory.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">{t('auth.signIn')}</Link>
      </section>
    )
  }
  return (
    <InventoryWorkspace
      client={client}
      userId={session.user.id}
    />
  )
}

function InventoryWorkspace({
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
  const inventoryQuery = useInventory(client, userId, couple?.id ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [extensionId, setExtensionId] = useState<string | null>(null)

  useEffect(() => {
    if (!couple?.id) return
    void expireLoveInventory(client)
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ['love-inventory', userId, couple.id],
        })
      })
      .catch(() => undefined)
  }, [client, couple?.id, queryClient, userId])

  const retryCoupleQuery = coupleQuery.refetch
  const retryInventoryQuery = inventoryQuery.refetch
  if (coupleQuery.isError || coupleQuery.isPaused) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:inventory:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (coupleQuery.isPending) return <WorkspaceLoadState key="couple" pending={true} message={t('couple.error')} code="LOVEOS_DATA:inventory:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!coupleQuery.data) return <WorkspaceLoadState key="couple" pending={false} message={t('couple.error')} code="LOVEOS_DATA:inventory:COUPLE" retry={() => { void queryClient.cancelQueries({ queryKey: ['couple', userId], exact: true }).then(() => retryCoupleQuery()) }} />
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('inventory.title')}</h1>
        <p>{t('inventory.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">{t('couple.open')}</Link>
      </section>
    )
  }
  const workspaceCoupleId = couple.id
  if (inventoryQuery.isError || inventoryQuery.isPaused) return <WorkspaceLoadState key="feature" pending={false} message={t('inventory.loadError')} code="LOVEOS_DATA:inventory:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-inventory', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryInventoryQuery()])) }} />
  if (inventoryQuery.isPending) return <WorkspaceLoadState key="feature" pending={true} message={t('inventory.loadError')} code="LOVEOS_DATA:inventory:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-inventory', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryInventoryQuery()])) }} />
  if (!inventoryQuery.data) return <WorkspaceLoadState key="feature" pending={false} message={t('inventory.loadError')} code="LOVEOS_DATA:inventory:FEATURE" retry={() => { void Promise.all([queryClient.cancelQueries({ queryKey: ['love-inventory', userId, workspaceCoupleId], exact: true })]).then(() => Promise.all([retryInventoryQuery()])) }} />
  const activeCouple = couple

  const items = inventoryQuery.data?.items ?? []
  const usage = inventoryQuery.data?.usage ?? []

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ['love-inventory', userId, activeCouple.id],
    })
  }

  async function consume(item: InventoryItem) {
    if (
      item.voucher_type === 'mission_extension_voucher' &&
      extensionId !== item.id
    ) {
      setExtensionId(item.id)
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await consumeLoveInventoryItem(client, item.id)
      await refresh()
      setSuccess(t('inventory.consumed'))
    } catch {
      setError(t('inventory.actionError'))
    } finally {
      setBusy(false)
    }
  }

  async function submitExtension(
    event: FormEvent<HTMLFormElement>,
    item: InventoryItem,
  ) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const taskId = String(form.get('taskId') ?? '')
    const dueOn = String(form.get('dueOn') ?? '')
    const reason = String(form.get('reason') ?? '')
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await consumeLoveInventoryItem(
        client,
        item.id,
        taskId,
        dueOn,
        reason,
      )
      await refresh()
      setExtensionId(null)
      setSuccess(t('inventory.extensionRequested'))
    } catch {
      setError(t('inventory.actionError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-page couple-page inventory-page">
      <p className="eyebrow">LOVEOS · LOVE INVENTORY</p>
      <h1>{t('inventory.title')}</h1>
      <p className="page-intro">{t('inventory.intro')}</p>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="wallet-success" role="status">{success}</p>}
      {items.length === 0 ? (
        <p className="settings-card reward-empty">{t('inventory.empty')}</p>
      ) : (
        <div className="inventory-grid">
          {items.map((item) => (
            <article className="settings-card couple-card inventory-card" key={item.id}>
              <header>
                <div>
                  <span className="phase-pill">{t(`inventory.states.${item.state}`)}</span>
                  <h2>{item.title}</h2>
                </div>
                <strong>×{item.quantity}</strong>
              </header>
              {item.details && <p>{item.details}</p>}
              <p className="inventory-type">
                {t(`inventory.types.${item.voucher_type}`)}
              </p>
              {item.state === 'available' && item.owner_user_id === userId && (
                <>
                  {item.voucher_type === 'mission_extension_voucher' &&
                    extensionId === item.id && (
                      <form
                        className="inventory-extension-form"
                        onSubmit={(event) => void submitExtension(event, item)}
                      >
                        <label>
                          {t('inventory.taskId')}
                          <input name="taskId" required pattern="[0-9a-fA-F-]{36}" />
                        </label>
                        <label>
                          {t('inventory.proposedDue')}
                          <input name="dueOn" type="date" required />
                        </label>
                        <label>
                          {t('inventory.reason')}
                          <textarea name="reason" required maxLength={1000} rows={3} />
                        </label>
                        <button className="auth-submit" disabled={busy} type="submit">
                          {t('inventory.requestExtension')}
                        </button>
                      </form>
                    )}
                  {item.voucher_type !== 'mission_extension_voucher' && (
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => void consume(item)}
                      type="button"
                    >
                      {item.voucher_type === 'mission_retry_voucher'
                        ? t('inventory.unavailableEffect')
                        : t('inventory.consume')}
                    </button>
                  )}
                  {item.voucher_type === 'mission_extension_voucher' &&
                    extensionId !== item.id && (
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void consume(item)}
                        type="button"
                      >
                        {t('inventory.useExtension')}
                      </button>
                    )}
                </>
              )}
            </article>
          ))}
        </div>
      )}
      {usage.length > 0 && (
        <section className="settings-card couple-card inventory-history">
          <h2>{t('inventory.history')}</h2>
          <ul>
            {usage.map((entry) => (
              <li key={entry.id}>
                <strong>{t(`inventory.actions.${entry.action}`)}</strong>
                {entry.notes && <span>{entry.notes}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}
