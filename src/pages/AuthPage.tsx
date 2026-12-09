import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'

type AuthKind = 'signIn' | 'signUp' | 'forgot' | 'reset' | 'verified'

export function AuthPage({ kind }: { kind: AuthKind }) {
  const { t } = useTranslation()
  const { client, session, loading, recovery } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  if (!client) return <p role="status">{t('auth.unavailable')}</p>
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (
    session?.user.email_confirmed_at &&
    (kind === 'signIn' || kind === 'signUp')
  ) {
    return <Navigate to="/account" replace />
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client) return
    setError('')
    setMessage('')
    if ((kind === 'signUp' || kind === 'reset') && password !== confirmation) {
      setError(t('auth.passwordMismatch'))
      return
    }
    setBusy(true)
    try {
      if (kind === 'signIn') {
        const { error } = await client.auth.signInWithPassword({
          email,
          password,
        })
        if (error) throw error
      } else if (kind === 'signUp') {
        const { error } = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/account/verified`,
          },
        })
        if (error) throw error
        setMessage(t('auth.checkEmail'))
      } else if (kind === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/account/reset`,
        })
        if (error) throw error
        setMessage(t('auth.resetSent'))
      } else if (kind === 'reset' && recovery) {
        const { error } = await client.auth.updateUser({ password })
        if (error) throw error
        setPassword('')
        setConfirmation('')
        setMessage(t('auth.resetSuccess'))
      }
    } catch {
      setError(t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  const title = kind === 'verified' ? 'verified' : kind
  const hasPassword = kind === 'signIn' || kind === 'signUp' || kind === 'reset'
  const hasConfirmation = kind === 'signUp' || kind === 'reset'

  return (
    <section className="auth-page">
      <p className="eyebrow">LOVEOS · {t('auth.account')}</p>
      <h1>{t(`auth.${title}`)}</h1>
      <p className="page-intro">{t('auth.localOnly')}</p>
      <div className="settings-card auth-card">
        {kind === 'verified' ? (
          <>
            <p role={session ? 'status' : 'alert'}>
              {session ? t('auth.verifiedMessage') : t('auth.error')}
            </p>
            <Link
              className="text-link"
              to={session ? '/account' : '/account/sign-in'}
            >
              {session ? t('auth.openAccount') : t('auth.signIn')}
            </Link>
          </>
        ) : kind === 'reset' && message ? (
          <p role="status">{message}</p>
        ) : kind === 'reset' && !recovery ? (
          <p role="alert">{t('auth.recoveryRequired')}</p>
        ) : (
          <form onSubmit={submit} className="auth-form">
            {kind !== 'reset' && (
              <label>
                {t('auth.email')}
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
            )}
            {hasPassword && (
              <label>
                {t('auth.password')}
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  aria-label={t('auth.password')}
                  aria-describedby={
                    kind === 'signIn' ? undefined : 'auth-password-hint'
                  }
                  autoComplete={
                    kind === 'signIn' ? 'current-password' : 'new-password'
                  }
                  required
                  minLength={kind === 'signIn' ? undefined : 8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                {kind !== 'signIn' && (
                  <span className="auth-hint" id="auth-password-hint">
                    {t('auth.passwordHint')}
                  </span>
                )}
              </label>
            )}
            {hasConfirmation && (
              <label>
                {t('auth.confirmPassword')}
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="confirmation"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                />
              </label>
            )}
            {hasPassword && (
              <button
                type="button"
                className="auth-link-button"
                onClick={() => setShowPassword((value) => !value)}
              >
                {t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
              </button>
            )}
            {error && (
              <p role="alert" className="auth-error">
                {error}
              </p>
            )}
            {message && <p role="status">{message}</p>}
            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? t('auth.loading') : t('auth.submit')}
            </button>
          </form>
        )}
        {kind === 'signIn' && (
          <div className="auth-links">
            <Link to="/account/forgot">{t('auth.forgot')}</Link>
            <span>
              {t('auth.noAccount')}{' '}
              <Link to="/account/sign-up">{t('auth.signUp')}</Link>
            </span>
            <p>{t('auth.googleUnavailable')}</p>
          </div>
        )}
        {kind === 'signUp' && (
          <div className="auth-links">
            {t('auth.haveAccount')}{' '}
            <Link to="/account/sign-in">{t('auth.signIn')}</Link>
          </div>
        )}
      </div>
    </section>
  )
}

export function AccountPage() {
  const { t } = useTranslation()
  const { client, session } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [profileLoading, setProfileLoading] = useState(true)
  const [displayName, setDisplayName] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const userId = session?.user.id

  useEffect(() => {
    if (!client || !userId) return
    let active = true
    void client
      .from('profiles')
      .select('display_name')
      .eq('user_id', userId)
      .maybeSingle()
      .then(
        ({ data, error }) => {
          if (!active) return
          if (error) setError(t('auth.profileError'))
          else setDisplayName(data?.display_name ?? '')
          setProfileLoading(false)
        },
        () => {
          if (!active) return
          setError(t('auth.profileError'))
          setProfileLoading(false)
        },
      )
    return () => {
      active = false
    }
  }, [client, t, userId])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !userId) return
    setBusy(true)
    setError('')
    setProfileMessage('')
    try {
      const { error } = await client
        .from('profiles')
        .upsert({ user_id: userId, display_name: displayName.trim() })
      if (error) throw error
      setProfileMessage(t('auth.profileSaved'))
    } catch {
      setError(t('auth.profileError'))
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (!client) return
    setBusy(true)
    setError('')
    try {
      const { error } = await client.auth.signOut()
      if (error) setError(t('auth.signOutError'))
    } catch {
      setError(t('auth.signOutError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-page">
      <p className="eyebrow">LOVEOS · {t('auth.account')}</p>
      <h1>{t('auth.accountTitle')}</h1>
      <div className="settings-card auth-card">
        <p>{t('auth.signedInAs', { email: session?.user.email })}</p>
        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}
        {profileLoading ? (
          <p role="status">{t('auth.loading')}</p>
        ) : (
          <form
            className="auth-form"
            onSubmit={(event) => void saveProfile(event)}
          >
            <label>
              {t('auth.displayName')}
              <input
                type="text"
                name="display-name"
                maxLength={80}
                required
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </label>
            {profileMessage && <p role="status">{profileMessage}</p>}
            <button type="submit" className="auth-submit" disabled={busy}>
              {t('auth.saveProfile')}
            </button>
          </form>
        )}
        <button
          className="auth-submit"
          type="button"
          disabled={busy}
          onClick={() => void signOut()}
        >
          {busy ? t('auth.loading') : t('auth.signOut')}
        </button>
      </div>
    </section>
  )
}
