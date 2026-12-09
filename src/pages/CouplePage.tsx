import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import {
  acceptInvitation,
  createInvitation,
  invitationAction,
  previewInvitation,
  unbindCouple,
  type Preview,
} from '../features/couple/coupleService'

export function CouplePage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  const location = useLocation()
  if (!client) return <p role="status">{t('auth.unavailable')}</p>
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('couple.title')}</h1>
        <p>{t('couple.signInFirst')}</p>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  }
  return (
    <CoupleWorkspace
      key={`${session.user.id}:${location.key}`}
      client={client}
    />
  )
}

function CoupleWorkspace({ client }: { client: SupabaseClient }) {
  const { t, i18n } = useTranslation()
  const query = useCouple()
  const [token, setToken] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '',
  )
  const [created, setCreated] = useState<{
    invitation_id: string
    invitation_token: string
  } | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    function clearFragment() {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      )
    }
    function receiveLink() {
      const next = new URLSearchParams(window.location.hash.slice(1)).get(
        'token',
      )
      if (next === null) return
      setToken(next)
      setPreview(null)
      clearFragment()
    }
    if (new URLSearchParams(window.location.hash.slice(1)).has('token'))
      clearFragment()
    window.addEventListener('hashchange', receiveLink)
    return () => window.removeEventListener('hashchange', receiveLink)
  }, [])
  if (query.isPending) return <p role="status">{t('auth.loading')}</p>
  if (query.isError || !query.data)
    return (
      <p role="alert">
        {t('couple.error')}{' '}
        <button type="button" onClick={() => void query.refetch()}>
          {t('couple.refresh')}
        </button>
      </p>
    )

  const state = query.data
  const activeCreated =
    created &&
    state.invitations.find(
      (invitation) =>
        invitation.id === created.invitation_id &&
        invitation.state === 'pending',
    )
  const link =
    activeCreated && created
      ? `${window.location.origin}/couple/invite#token=${created.invitation_token}`
      : ''

  async function perform(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
    } catch {
      setError(t('couple.error'))
    } finally {
      setBusy(false)
    }
  }

  async function refresh() {
    const result = await query.refetch()
    if (result.error) throw result.error
  }

  function statusMessage(status: string) {
    switch (status) {
      case 'expired':
        return t('couple.expired')
      case 'rate_limited':
        return t('couple.rateLimited')
      case 'already_bound':
        return t('couple.alreadyBound')
      case 'profile_required':
        return t('couple.profileRequired')
      default:
        return t('couple.invalid')
    }
  }

  async function onPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await perform(async () => {
      const result = await previewInvitation(client, token.trim())
      if (result.status !== 'valid') {
        setPreview(null)
        setError(statusMessage(result.status))
        return
      }
      setPreview(result)
    })
  }

  async function copy(value: string) {
    await perform(async () => {
      await navigator.clipboard.writeText(value)
      setMessage(t('couple.copied'))
    })
  }

  const date = (value: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))

  return (
    <section className="auth-page couple-page">
      <p className="eyebrow">LOVEOS · {t('couple.open')}</p>
      <h1>{state.couple ? t('couple.bound') : t('couple.title')}</h1>
      <p className="page-intro">{t('couple.localOnly')}</p>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {state.couple ? (
        <div className="settings-card couple-card">
          <h2>{state.couple.couple_name}</h2>
          <h2>
            {t('couple.partner', {
              name:
                state.settings?.nickname_for_partner ||
                state.couple.partner_name ||
                '—',
            })}
          </h2>
          <div className="couple-dashboard-links">
            <Link className="text-link" to="/couple/settings">
              {t('coupleModes.settings')}
            </Link>
            <Link className="text-link" to="/couple/modes">
              {t('coupleModes.modes')}
            </Link>
          </div>
          <p>{t('couple.unavailable')}</p>
          {!leaving ? (
            <button
              type="button"
              className="auth-link-button"
              onClick={() => setLeaving(true)}
            >
              {t('couple.leave')}
            </button>
          ) : (
            <div className="couple-actions">
              <p>{t('couple.leaveConfirm')}</p>
              <button
                type="button"
                className="auth-submit"
                disabled={busy}
                onClick={() =>
                  void perform(async () => {
                    await unbindCouple(client)
                    setCreated(null)
                    setPreview(null)
                    setLeaving(false)
                    await refresh()
                  })
                }
              >
                {t('couple.leaveAction')}
              </button>
              <button
                type="button"
                className="auth-link-button"
                onClick={() => setLeaving(false)}
              >
                {t('couple.cancel')}
              </button>
            </div>
          )}
        </div>
      ) : !state.displayName ? (
        <div className="settings-card couple-card">
          <p>{t('couple.profileRequired')}</p>
          <Link className="text-link" to="/account">
            {t('auth.openAccount')}
          </Link>
        </div>
      ) : (
        <>
          <p>{t('couple.intro')}</p>
          <div className="settings-card couple-card">
            <button
              type="button"
              className="auth-submit"
              disabled={busy}
              onClick={() =>
                void perform(async () => {
                  const next = await createInvitation(client)
                  await refresh()
                  setCreated(next)
                })
              }
            >
              {state.invitations.some((item) => item.role === 'creator')
                ? t('couple.createAgain')
                : t('couple.create')}
            </button>
            {activeCreated && created && (
              <div className="couple-code">
                <p>{t('couple.codeHint')}</p>
                <label>
                  {t('couple.code')}
                  <input readOnly value={created.invitation_token} />
                </label>
                <p>
                  {t('couple.expires', {
                    date: date(activeCreated.expires_at),
                  })}
                </p>
                <div className="couple-actions">
                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={() => void copy(created.invitation_token)}
                  >
                    {t('couple.copyCode')}
                  </button>
                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={() => void copy(link)}
                  >
                    {t('couple.copyLink')}
                  </button>
                </div>
                <div className="couple-qr">
                  <QRCodeSVG value={link} size={160} title={t('couple.qr')} />
                </div>
              </div>
            )}
          </div>
          <div className="settings-card couple-card">
            <form
              className="auth-form"
              onSubmit={(event) => void onPreview(event)}
            >
              <label>
                {t('couple.enter')}
                <input
                  value={token}
                  onChange={(event) => {
                    setToken(event.target.value)
                    setPreview(null)
                  }}
                  autoComplete="off"
                  required
                />
              </label>
              <button type="submit" className="auth-submit" disabled={busy}>
                {t('couple.preview')}
              </button>
            </form>
            {preview?.status === 'valid' && (
              <div className="couple-actions">
                <p>{t('couple.from', { name: preview.creator_name })}</p>
                {preview.expires_at && (
                  <p>
                    {t('couple.expires', { date: date(preview.expires_at) })}
                  </p>
                )}
                <button
                  type="button"
                  className="auth-submit"
                  disabled={busy}
                  onClick={() =>
                    void perform(async () => {
                      const result = await acceptInvitation(
                        client,
                        token.trim(),
                      )
                      if (result !== 'accepted') {
                        setError(statusMessage(result))
                        setPreview(null)
                        return
                      }
                      setPreview(null)
                      setToken('')
                      await refresh()
                      setMessage(t('couple.success'))
                    })
                  }
                >
                  {t('couple.accept')}
                </button>
                <button
                  type="button"
                  className="auth-link-button"
                  onClick={() => {
                    setPreview(null)
                    setToken('')
                  }}
                >
                  {t('couple.decline')}
                </button>
              </div>
            )}
          </div>
          <div className="settings-card couple-card">
            <h2>{t('couple.pending')}</h2>
            {state.invitations.map((item) => (
              <div className="couple-invitation" key={item.id}>
                <p>
                  {item.state === 'expired'
                    ? t('couple.expired')
                    : item.role === 'recipient'
                      ? t('couple.waitingConfirmation')
                      : item.state === 'accepted'
                        ? t('couple.acceptedBy', {
                            name: item.partner_name ?? '—',
                          })
                        : t('couple.waiting')}
                </p>
                <p>{t('couple.expires', { date: date(item.expires_at) })}</p>
                {item.state !== 'expired' && (
                  <div className="couple-actions">
                    {item.role === 'creator' &&
                      item.state === 'accepted' &&
                      item.partner_name && (
                        <button
                          type="button"
                          className="auth-submit"
                          disabled={busy}
                          onClick={() =>
                            void perform(async () => {
                              await invitationAction(
                                client,
                                'confirm_couple_invitation',
                                item.id,
                              )
                              setCreated(null)
                              await refresh()
                            })
                          }
                        >
                          {t('couple.confirm')}
                        </button>
                      )}
                    <button
                      type="button"
                      className="auth-link-button"
                      disabled={busy}
                      onClick={() =>
                        void perform(async () => {
                          await invitationAction(
                            client,
                            item.role === 'creator'
                              ? 'cancel_couple_invitation'
                              : 'reject_couple_invitation',
                            item.id,
                          )
                          setCreated(null)
                          await refresh()
                          setMessage(t('couple.cancelled'))
                        })
                      }
                    >
                      {t(
                        item.role === 'creator'
                          ? 'couple.cancel'
                          : 'couple.decline',
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
            <button
              type="button"
              className="auth-link-button"
              disabled={busy}
              onClick={() => void perform(refresh)}
            >
              {t('couple.refresh')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
