import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import {
  saveCoupleSettings,
  type CoupleSettings,
} from '../features/couple/coupleService'

export function CoupleSettingsPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) return <p role="status">{t('auth.unavailable')}</p>
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('coupleModes.settings')}</h1>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  }
  return <SettingsWorkspace key={session.user.id} client={client} />
}

function SettingsWorkspace({
  client,
}: {
  client: NonNullable<ReturnType<typeof useAuth>['client']>
}) {
  const { t } = useTranslation()
  const query = useCouple()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  if (query.isPending) return <p role="status">{t('auth.loading')}</p>
  if (query.isError || !query.data)
    return <p role="alert">{t('couple.error')}</p>
  if (!query.data.couple || !query.data.settings) {
    return (
      <section className="auth-page">
        <h1>{t('coupleModes.settings')}</h1>
        <p>{t('couple.profileRequired')}</p>
        <Link className="text-link" to="/couple/invite">
          {t('couple.open')}
        </Link>
      </section>
    )
  }
  const { couple, settings } = query.data
  const formKey = `${couple.id}:${settings.couple_name}:${settings.relationship_start_date}:${settings.anniversary_date}:${settings.shared_theme}:${settings.nickname_for_partner}:${settings.role_label}`
  return (
    <SettingsForm
      key={formKey}
      client={client}
      initial={settings}
      busy={busy}
      setBusy={setBusy}
      error={error}
      setError={setError}
      message={message}
      setMessage={setMessage}
      invalidate={() => queryClient.invalidateQueries({ queryKey: ['couple'] })}
    />
  )
}

function SettingsForm({
  client,
  initial,
  busy,
  setBusy,
  error,
  setError,
  message,
  setMessage,
  invalidate,
}: {
  client: NonNullable<ReturnType<typeof useAuth>['client']>
  initial: CoupleSettings
  busy: boolean
  setBusy: (busy: boolean) => void
  error: string
  setError: (message: string) => void
  message: string
  setMessage: (message: string) => void
  invalidate: () => Promise<void>
}) {
  const { t } = useTranslation()
  const [coupleName, setCoupleName] = useState(initial.couple_name)
  const [startDate, setStartDate] = useState(
    initial.relationship_start_date ?? '',
  )
  const [anniversary, setAnniversary] = useState(initial.anniversary_date ?? '')
  const [theme, setTheme] = useState(initial.shared_theme)
  const [nickname, setNickname] = useState(initial.nickname_for_partner ?? '')
  const [role, setRole] = useState(initial.role_label ?? '')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await saveCoupleSettings(client, {
        couple_name: coupleName.trim(),
        relationship_start_date: startDate || null,
        anniversary_date: anniversary || null,
        shared_theme: theme,
        nickname_for_partner: nickname.trim() || null,
        role_label: role.trim() || null,
      })
      await invalidate()
      setMessage(t('coupleSettings.saved'))
    } catch {
      setError(t('coupleSettings.error'))
    } finally {
      setBusy(false)
    }
  }
  function reset() {
    setCoupleName(initial.couple_name)
    setStartDate(initial.relationship_start_date ?? '')
    setAnniversary(initial.anniversary_date ?? '')
    setTheme(initial.shared_theme)
    setNickname(initial.nickname_for_partner ?? '')
    setRole(initial.role_label ?? '')
    setError('')
    setMessage('')
  }
  return (
    <section className="auth-page couple-page">
      <p className="eyebrow">LOVEOS · {t('coupleModes.settings')}</p>
      <h1>{t('coupleSettings.title')}</h1>
      <p className="page-intro">{t('coupleSettings.intro')}</p>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <form
        className="settings-card auth-form couple-settings-form"
        onSubmit={(event) => void submit(event)}
      >
        <label>
          {t('coupleSettings.name')}
          <input
            value={coupleName}
            maxLength={80}
            minLength={1}
            required
            onChange={(event) => setCoupleName(event.target.value)}
          />
        </label>
        <label>
          {t('coupleSettings.startDate')}
          <input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
        <label>
          {t('coupleSettings.anniversary')}
          <input
            type="date"
            value={anniversary}
            onChange={(event) => setAnniversary(event.target.value)}
          />
        </label>
        <label>
          {t('coupleSettings.theme')}
          <select
            value={theme}
            onChange={(event) =>
              setTheme(event.target.value as CoupleSettings['shared_theme'])
            }
          >
            <option value="rose">{t('coupleSettings.themeRose')}</option>
            <option value="ocean">{t('coupleSettings.themeOcean')}</option>
            <option value="lavender">
              {t('coupleSettings.themeLavender')}
            </option>
            <option value="system">{t('coupleSettings.themeSystem')}</option>
          </select>
        </label>
        <p className="couple-form-note">{t('coupleSettings.personalNote')}</p>
        <label>
          {t('coupleSettings.nickname')}
          <input
            value={nickname}
            maxLength={60}
            onChange={(event) => setNickname(event.target.value)}
          />
        </label>
        <label>
          {t('coupleSettings.roleLabel')}
          <input
            value={role}
            maxLength={40}
            onChange={(event) => setRole(event.target.value)}
          />
        </label>
        <div className="couple-actions couple-form-actions">
          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? t('auth.loading') : t('coupleSettings.save')}
          </button>
          <button
            type="button"
            className="auth-link-button"
            disabled={busy}
            onClick={reset}
          >
            {t('coupleSettings.cancel')}
          </button>
          <Link className="text-link" to="/couple/modes">
            {t('coupleModes.modes')}
          </Link>
        </div>
      </form>
    </section>
  )
}
