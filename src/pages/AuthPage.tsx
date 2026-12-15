import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { queryClient } from '../services/queryClient'
import { LegalLinks } from './LegalPage'

type AuthKind = 'signIn' | 'signUp' | 'forgot' | 'reset' | 'verified'

export function AuthPage({ kind }: { kind: AuthKind }) {
  const { t } = useTranslation()
  const { client, session, loading, recovery } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [googleError, setGoogleError] = useState('')
  const navigationState: unknown = location.state
  const accountDeleted =
    typeof navigationState === 'object' &&
    navigationState !== null &&
    'accountDeleted' in navigationState &&
    navigationState.accountDeleted === true
  const googleEnabled =
    import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true' &&
    (import.meta.env.DEV || import.meta.env.VITE_HOSTED_AUTH_ENABLED === 'true')

  if (!client) return (
    <>
      <p role="status">{t('auth.unavailable')}</p>
      <LegalLinks />
    </>
  )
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
    setGoogleError('')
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

  async function signInWithGoogle() {
    if (!client || !googleEnabled) return
    setBusy(true)
    setError('')
    setGoogleError('')
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/account` },
      })
      if (error) throw error
    } catch {
      setGoogleError(t('auth.googleError'))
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
      <p className="page-intro">{t(import.meta.env.DEV ? 'auth.localOnly' : 'auth.hostedNotice')}</p>
      <div className="settings-card auth-card">
        {kind === 'signIn' && accountDeleted && (
          <p role="status">{t('auth.accountDeleted')}</p>
        )}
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
            {googleEnabled ? (
              <>
                <button type="button" className="auth-link-button" disabled={busy}
                  onClick={() => void signInWithGoogle()}>
                  {t('auth.googleSignIn')}
                </button>
                {googleError && <p role="alert" className="auth-error">{googleError}</p>}
              </>
            ) : <p>{t('auth.googleUnavailable')}</p>}
          </div>
        )}
        {kind === 'signUp' && (
          <div className="auth-links">
            {t('auth.haveAccount')}{' '}
            <Link to="/account/sign-in">{t('auth.signIn')}</Link>
          </div>
        )}
      </div>
      <LegalLinks />
    </section>
  )
}

export function AccountPage() {
  const { t } = useTranslation()
  const { client, session } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [profileLoading, setProfileLoading] = useState(true)
  const [displayName, setDisplayName] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteMethod, setDeleteMethod] = useState<'password' | 'email'>('password')
  const [deleteChallenge, setDeleteChallenge] = useState<string | null>(null)
  const [deleteCode, setDeleteCode] = useState('')
  const [deleteConfirmed, setDeleteConfirmed] = useState(false)
  const [deleted, setDeleted] = useState(false)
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
      const { error } = await client.auth.signOut({ scope: 'global' })
      if (error) setError(t('auth.signOutError'))
    } catch {
      setError(t('auth.signOutError'))
    } finally {
      setBusy(false)
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !session?.user.email || !deleteConfirmed) return
    setBusy(true)
    setError('')
    let accountDeleted = false
    try {
      let challengeId = deleteChallenge
      if (deleteMethod === 'password') {
        const challenge = await client.rpc('prepare_account_deletion')
        if (challenge.error) throw challenge.error
        challengeId = challenge.data
      }
      if (!challengeId) throw new Error('Deletion challenge unavailable')
      const reauthentication = deleteMethod === 'password'
        ? await client.auth.signInWithPassword({
            email: session.user.email,
            password: deletePassword,
          })
        : await client.auth.verifyOtp({
            email: session.user.email,
            token: deleteCode,
            type: 'email',
          })
      if (reauthentication.error) throw reauthentication.error
      if (reauthentication.data.user?.id !== userId)
        throw new Error('Reauthenticated account does not match')
      const result = await client.rpc('delete_own_account', {
        challenge_id: challengeId,
      })
      if (result.error) throw result.error
      accountDeleted = true
      setDeleted(true)
      queryClient.clear()
      const signOutResult = await client.auth.signOut({ scope: 'local' })
      if (signOutResult.error) throw signOutResult.error
      navigate('/account/sign-in', {
        replace: true,
        state: { accountDeleted: true },
      })
    } catch {
      setError(
        t(accountDeleted ? 'auth.deletedSignOutError' : 'auth.deleteError'),
      )
    } finally {
      setDeletePassword('')
      setDeleteCode('')
      setBusy(false)
    }
  }

  async function sendDeletionCode() {
    if (!client || !session?.user.email) return
    setBusy(true)
    setError('')
    setDeleteChallenge(null)
    setDeleteCode('')
    try {
      const challenge = await client.rpc('prepare_account_deletion')
      if (challenge.error) throw challenge.error
      if (typeof challenge.data !== 'string' || !challenge.data)
        throw new Error('Deletion challenge unavailable')
      const sent = await client.auth.signInWithOtp({
        email: session.user.email,
        options: { shouldCreateUser: false },
      })
      if (sent.error) throw sent.error
      setDeleteChallenge(challenge.data)
    } catch {
      setError(t('auth.deleteCodeError'))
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
        {deleted ? (
          <p role="status">{t('auth.accountDeleted')}</p>
        ) : profileLoading ? (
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
          className="auth-submit account-signout"
          type="button"
          disabled={busy}
          onClick={() => void signOut()}
        >
          {busy ? t('auth.loading') : t('auth.signOut')}
        </button>
        <p>{t('auth.signOutAllHint')}</p>
        {!deleted && !deleting && (
          <button
            type="button"
            className="auth-link-button account-delete-link"
            disabled={busy}
            onClick={() => setDeleting(true)}
          >
            {t('auth.deleteAccount')}
          </button>
        )}
        {!deleted && deleting && (
          <form
            className="auth-form"
            onSubmit={(event) => void deleteAccount(event)}
          >
            <h2>{t('auth.deleteAccount')}</h2>
            <p>{t('auth.deleteWarning')}</p>
            <label>
              {t('auth.deleteMethod')}
              <select value={deleteMethod} onChange={(event) => {
                setDeleteMethod(event.target.value === 'email' ? 'email' : 'password')
                setDeleteChallenge(null)
                setDeleteCode('')
                setDeletePassword('')
              }}>
                <option value="password">{t('auth.deleteMethodPassword')}</option>
                <option value="email">{t('auth.deleteMethodEmail')}</option>
              </select>
            </label>
            {deleteMethod === 'password' ? (
              <label>
                {t('auth.deletePassword')}
                <input
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(event) => setDeletePassword(event.target.value)}
                  required
                />
              </label>
            ) : (
              <>
                <button type="button" className="auth-link-button" disabled={busy}
                  onClick={() => void sendDeletionCode()}>
                  {t('auth.deleteSendCode')}
                </button>
                {deleteChallenge && (
                  <label>
                    {t('auth.deleteCodeSent')}
                    <input type="text" inputMode="numeric" autoComplete="one-time-code"
                      pattern="[0-9]{6}" maxLength={6} value={deleteCode}
                      onChange={(event) => setDeleteCode(event.target.value)} required />
                  </label>
                )}
              </>
            )}
            <label>
              <input
                type="checkbox"
                checked={deleteConfirmed}
                onChange={(event) => setDeleteConfirmed(event.target.checked)}
                required
              />
              {t('auth.deleteConfirm')}
            </label>
            <button type="submit" className="auth-submit"
              disabled={busy || (deleteMethod === 'email' && !deleteChallenge)}>
              {t('auth.deleteAction')}
            </button>
            <button
              type="button"
              className="auth-link-button"
              disabled={busy}
              onClick={() => {
                setDeleting(false)
                setDeletePassword('')
                setDeleteChallenge(null)
                setDeleteCode('')
                setDeleteMethod('password')
                setDeleteConfirmed(false)
              }}
            >
              {t('auth.deleteCancel')}
            </button>
          </form>
        )}
      </div>
      <LegalLinks />
    </section>
  )
}
