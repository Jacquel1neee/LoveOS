import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { uxCopy } from '../../locales/ux'
import type { MissionSubmission, MissionTask } from './missionService'

export function QuickMissionReview({ task, submission, busy, onReview }: {
  task: MissionTask
  submission: MissionSubmission
  busy: boolean
  onReview: (payload: Record<string, unknown>) => void
}) {
  const { t, i18n } = useTranslation()
  const copy = uxCopy(i18n?.resolvedLanguage)
  const [stars, setStars] = useState(0)
  const [feedback, setFeedback] = useState('')
  return (
    <form className="love-inline-review" onSubmit={(event) => {
      event.preventDefault()
      if (busy || stars < 1 || stars > 5) return
      onReview({ decision: 'approve', feedback: feedback.trim(),
        scores: Object.fromEntries(task.rating_criteria.map((criterion) => [criterion.key, stars * 20])),
        bonus_awarded: 0 })
    }}>
      <p className="love-quick-hint">{submission.notes}</p>
      {submission.explanation && <p className="love-quick-hint">{submission.explanation}</p>}
      <div className="love-quick-stars" role="group" aria-label={t('missions.rating')}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button key={star} type="button" aria-label={t('missions.quick.stars', { count: star })}
            aria-pressed={stars === star} disabled={busy} onClick={() => setStars(star)}>
            {star <= stars ? '★' : '☆'}
          </button>
        ))}
      </div>
      <div className="love-quick-options" role="group" aria-label={t('missions.feedback')}>
        {copy.encouragement.map((phrase) => <button type="button" key={phrase} className="love-quick-chip" aria-pressed={feedback === phrase} disabled={busy} onClick={() => setFeedback(phrase)}>{phrase}</button>)}
      </div>
      <label>{t('missions.feedback')}
        <input value={feedback} onChange={(event) => setFeedback(event.target.value)}
          maxLength={2000} disabled={busy} />
      </label>
      <button className="auth-submit" type="submit" disabled={busy || stars === 0}>{t('missions.approve')}</button>
    </form>
  )
}
