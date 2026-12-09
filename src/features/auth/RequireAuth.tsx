import { useTranslation } from 'react-i18next'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function RequireAuth() {
  const { t } = useTranslation()
  const { client, loading, session } = useAuth()
  if (!client) return <p role="status">{t('auth.unavailable')}</p>
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return <Navigate to="/account/sign-in" replace />
  }
  return <Outlet />
}
