import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'

// Mounted only when open; native modal supplies focus containment and inert background.
export function MissionSheet({ title, busy, onClose, children }: {
  title: string
  busy: boolean
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.activeElement
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  return (
    <dialog ref={dialogRef} className="love-mission-sheet" aria-label={title}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
      <div className="love-sheet-header">
        <span className="love-sheet-handle" aria-hidden="true" />
        <button type="button" className="icon-button" aria-label={t('missions.cancel')}
          disabled={busy} onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </div>
      {children}
    </dialog>
  )
}
