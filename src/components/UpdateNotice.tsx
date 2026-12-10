import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function UpdateNotice() {
  const { t } = useTranslation()
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const [needsReload, setNeedsReload] = useState(false)
  const [error, setError] = useState(false)
  const applying = useRef(false)
  const updateTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    let active = true
    let hadController = Boolean(navigator.serviceWorker.controller)
    let registration: ServiceWorkerRegistration | undefined
    let installing: ServiceWorker | null = null
    const onStateChange = () => {
      if (active && installing?.state === 'installed' && navigator.serviceWorker.controller)
        setWaiting(installing)
    }
    const onUpdateFound = () => {
      installing?.removeEventListener('statechange', onStateChange)
      installing = registration?.installing ?? null
      installing?.addEventListener('statechange', onStateChange)
      onStateChange()
    }
    const onControllerChange = () => {
      if (!hadController) {
        hadController = true
        return
      }
      if (updateTimer.current) clearTimeout(updateTimer.current)
      if (applying.current) {
        window.location.reload()
      } else {
        setWaiting(null)
        setNeedsReload(true)
      }
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    void navigator.serviceWorker.register('/sw.js').then((registered) => {
      if (!active) return
      registration = registered
      if (registered.waiting && navigator.serviceWorker.controller)
        setWaiting(registered.waiting)
      registered.addEventListener('updatefound', onUpdateFound)
      onUpdateFound()
    }).catch(() => {
      if (active) setError(true)
    })
    return () => {
      active = false
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      registration?.removeEventListener('updatefound', onUpdateFound)
      installing?.removeEventListener('statechange', onStateChange)
      if (updateTimer.current) clearTimeout(updateTimer.current)
    }
  }, [])

  if (!waiting && !needsReload && !error) return null
  return (
    <div className="update-notice" role="status">
      {waiting || needsReload ? (
        <>
          <span>{t('shell.updateAvailable')}</span>
          <button type="button" className="secondary-button" onClick={() => {
            if (needsReload) {
              window.location.reload()
            } else if (waiting) {
              try {
                applying.current = true
                setError(false)
                if (updateTimer.current) clearTimeout(updateTimer.current)
                updateTimer.current = setTimeout(() => {
                  applying.current = false
                  setError(true)
                }, 10_000)
                waiting.postMessage({ type: 'SKIP_WAITING' })
              } catch {
                applying.current = false
                if (updateTimer.current) clearTimeout(updateTimer.current)
                setError(true)
              }
            }
          }}>
            {t('shell.updateNow')}
          </button>
        </>
      ) : <span>{t('shell.updateError')}</span>}
      {error && (waiting || needsReload) && <span>{t('shell.updateError')}</span>}
    </div>
  )
}
