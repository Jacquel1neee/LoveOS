import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { uxCopy } from '../locales/ux'

// Disabled dependent queries are not loading. Only render this after checking
// the parent query and confirmed couple membership.
export function WorkspaceLoadState({ pending, message, code, retry }: {
  pending: boolean
  message: string
  code: string
  retry: () => void
}) {
  const { t, i18n } = useTranslation()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => setSlow(true), 15000)
    return () => window.clearTimeout(timer)
  }, [pending])
  if (pending && !slow) return <p role="status">{t('auth.loading')}</p>
  return <section className="settings-card love-home-state">
    <p role="alert">{message}</p>
    <small className="love-error-code">{code}</small>
    <button type="button" className="secondary-button" onClick={retry}>{uxCopy(i18n.resolvedLanguage).retry}</button>
  </section>
}
