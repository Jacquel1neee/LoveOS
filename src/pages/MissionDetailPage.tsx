import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import {
  setMissionChecklistItem,
  transitionMission,
  type MissionAction,
  type MissionTask,
  type MissionWorkspace,
} from '../features/missions/missionService'
import { useMissions } from '../features/missions/useMissions'

export function MissionDetailPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) return <p role="status">{t('auth.unavailable')}</p>
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('missions.title')}</h1>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  }
  return (
    <MissionDetailWorkspace
      client={client}
      userId={session.user.id}
      key={session.user.id}
    />
  )
}

function MissionDetailWorkspace({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { t } = useTranslation()
  const { missionId } = useParams()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const missionQuery = useMissions(couple?.id ?? null)
  if (!missionId) return <Navigate to="/missions" replace />
  if (coupleQuery.isPending) return <p role="status">{t('auth.loading')}</p>
  if (coupleQuery.isError || !coupleQuery.data)
    return <p role="alert">{t('couple.error')}</p>
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('missions.title')}</h1>
        <p>{t('missions.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">
          {t('missions.openCouple')}
        </Link>
      </section>
    )
  }
  if (
    !couple.active_modes.includes('mission') &&
    !couple.active_modes.includes('rpg')
  ) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('missions.title')}</h1>
        <p>{t('missions.noMode')}</p>
        <Link className="text-link" to="/couple/modes">
          {t('missions.openModes')}
        </Link>
      </section>
    )
  }
  if (missionQuery.isPending)
    return <p role="status">{t('missions.loading')}</p>
  if (missionQuery.isError || !missionQuery.data)
    return <p role="alert">{t('missions.error')}</p>
  const task = missionQuery.data.tasks.find((item) => item.id === missionId)
  if (!task) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('missions.title')}</h1>
        <p>{t('missions.noTasks')}</p>
        <Link className="text-link" to="/missions">
          {t('missions.back')}
        </Link>
      </section>
    )
  }
  return (
    <MissionDetail
      key={task.id}
      client={client}
      couplePaused={coupleQuery.data.game?.game_paused ?? false}
      task={task}
      userId={userId}
      workspace={missionQuery.data}
    />
  )
}

function MissionDetail({
  client,
  couplePaused,
  task,
  userId,
  workspace,
}: {
  client: SupabaseClient
  couplePaused: boolean
  task: MissionTask
  userId: string
  workspace: MissionWorkspace
}) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notes, setNotes] = useState('')
  const [explanation, setExplanation] = useState('')
  const [feedback, setFeedback] = useState('')
  const [scores, setScores] = useState<Record<string, number>>(
    Object.fromEntries(
      task.rating_criteria.map((criterion) => [criterion.key, 80]),
    ),
  )
  const [bonus, setBonus] = useState('0')
  const [disputeReason, setDisputeReason] = useState('')
  const [resolution, setResolution] = useState('')
  const [extensionReason, setExtensionReason] = useState('')
  const [proposedDue, setProposedDue] = useState('')
  const [checklistOverrides, setChecklistOverrides] = useState<
    Record<string, boolean>
  >({})
  const creator = task.created_by === userId
  const assignee = task.assigned_to === userId
  const canManage = creator
  const taskChecklist = workspace.checklist
    .filter((item) => item.task_id === task.id)
    .sort((a, b) => a.position - b.position)
  const taskExtensions = workspace.extensions.filter(
    (item) => item.task_id === task.id,
  )
  const taskHistory = workspace.history
    .filter((item) => item.task_id === task.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const pendingExtension = taskExtensions.find(
    (item) => item.status === 'pending',
  )

  async function mutate(
    action: MissionAction,
    payload: Record<string, unknown> = {},
  ): Promise<boolean> {
    setBusy(true)
    setError('')
    try {
      await transitionMission(client, task.id, action, payload)
      await queryClient.invalidateQueries({ queryKey: ['missions'] })
      if (action === 'complete') {
        await queryClient.invalidateQueries({ queryKey: ['wallet-overview'] })
        await queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] })
      }
      return true
    } catch {
      setError(t('missions.error'))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function submitWork(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const saved = await mutate(
      task.status === 'revision_requested' ? 'resubmit' : 'submit',
      {
        notes: notes.trim(),
        explanation: explanation.trim() || null,
      },
    )
    if (saved) {
      setNotes('')
      setExplanation('')
    }
  }

  async function updateChecklist(itemId: string, complete: boolean) {
    const previous =
      taskChecklist.find((item) => item.id === itemId)?.is_complete ?? false
    setChecklistOverrides((current) => ({ ...current, [itemId]: complete }))
    setBusy(true)
    setError('')
    try {
      await setMissionChecklistItem(client, task.id, itemId, complete)
      await queryClient.invalidateQueries({ queryKey: ['missions'] })
    } catch {
      setChecklistOverrides((current) => ({ ...current, [itemId]: previous }))
      setError(t('missions.error'))
    } finally {
      setBusy(false)
    }
  }

  async function submitReview(decision: 'approve' | 'request_revision') {
    if (decision === 'request_revision' && !feedback.trim()) {
      setError(t('missions.feedbackRequired'))
      return
    }
    await mutate('review', {
      decision,
      feedback: feedback.trim(),
      scores,
      bonus_awarded: Number(bonus),
    })
  }

  async function submitExtension(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const saved = await mutate('request_extension', {
      proposed_due_on: proposedDue,
      reason: extensionReason.trim(),
    })
    if (saved) {
      setExtensionReason('')
      setProposedDue('')
    }
  }

  const taskActions = (
    <div className="mission-actions">
      {task.status === 'draft' && canManage && !couplePaused && (
        <ActionButton
          action="publish"
          busy={busy}
          label={t('missions.actions.publish')}
          onClick={() => void mutate('publish')}
        />
      )}
      {task.status === 'published' && assignee && (
        <>
          {!couplePaused && (
            <ActionButton
              action="accept"
              busy={busy}
              label={t('missions.actions.accept')}
              onClick={() => void mutate('accept')}
            />
          )}
          <ActionButton
            action="decline"
            busy={busy}
            label={t('missions.actions.decline')}
            secondary
            onClick={() => void mutate('decline')}
          />
        </>
      )}
      {task.status === 'accepted' && assignee && !couplePaused && (
        <ActionButton
          action="start"
          busy={busy}
          label={t('missions.actions.start')}
          onClick={() => void mutate('start')}
        />
      )}
      {task.status === 'submitted' && canManage && !couplePaused && (
        <p>{t('missions.rating')}</p>
      )}
      {task.status === 'reviewed' && assignee && !couplePaused && (
        <form
          className="mission-action-form"
          onSubmit={(event) => {
            event.preventDefault()
            void mutate('dispute', { reason: disputeReason.trim() })
          }}
        >
          <label>
            {t('missions.disputeReason')}
            <textarea
              required
              maxLength={2000}
              rows={3}
              value={disputeReason}
              onChange={(event) => setDisputeReason(event.target.value)}
            />
          </label>
          <button className="auth-link-button" disabled={busy} type="submit">
            {t('missions.dispute')}
          </button>
        </form>
      )}
      {task.status === 'reviewed' && canManage && !couplePaused && (
        <ActionButton
          action="complete"
          busy={busy}
          label={t('missions.complete')}
          onClick={() => void mutate('complete')}
        />
      )}
      {task.status === 'disputed' && canManage && !couplePaused && (
        <form
          className="mission-action-form"
          onSubmit={(event) => {
            event.preventDefault()
            void mutate('resolve_dispute', {
              decision: 'request_revision',
              resolution: resolution.trim(),
            })
          }}
        >
          <label>
            {t('missions.resolution')}
            <textarea
              required
              maxLength={2000}
              rows={3}
              value={resolution}
              onChange={(event) => setResolution(event.target.value)}
            />
          </label>
          <div className="mission-actions">
            <button className="auth-submit" disabled={busy} type="submit">
              {t('missions.requestRevisionResolution')}
            </button>
            <button
              className="auth-link-button"
              disabled={busy || !resolution.trim()}
              onClick={() =>
                void mutate('resolve_dispute', {
                  decision: 'uphold',
                  resolution: resolution.trim(),
                })
              }
              type="button"
            >
              {t('missions.uphold')}
            </button>
          </div>
        </form>
      )}
      {task.status === 'extension_requested' && canManage && !couplePaused && (
        <div className="mission-actions">
          <ActionButton
            action="approve_extension"
            busy={busy}
            label={t('missions.approveExtension')}
            onClick={() => void mutate('approve_extension')}
          />
          <ActionButton
            action="reject_extension"
            busy={busy}
            label={t('missions.rejectExtension')}
            secondary
            onClick={() => void mutate('reject_extension')}
          />
        </div>
      )}
      {task.status === 'extension_requested' && assignee && !couplePaused && (
        <ActionButton
          action="cancel_extension"
          busy={busy}
          label={t('missions.cancelExtension')}
          secondary
          onClick={() => void mutate('cancel_extension')}
        />
      )}
      {task.status === 'paused' && canManage && !couplePaused && (
        <ActionButton
          action="resume"
          busy={busy}
          label={t('missions.actions.resume')}
          onClick={() => void mutate('resume')}
        />
      )}
      {canManage &&
        task.status !== 'completed' &&
        task.status !== 'declined' &&
        task.status !== 'cancelled' &&
        task.status !== 'expired' && (
          <div className="mission-actions">
            {task.status !== 'paused' &&
              !couplePaused &&
              [
                'draft',
                'published',
                'accepted',
                'in_progress',
                'submitted',
                'reviewed',
                'revision_requested',
              ].includes(task.status) && (
                <ActionButton
                  action="pause"
                  busy={busy}
                  label={t('missions.actions.pause')}
                  secondary
                  onClick={() => void mutate('pause')}
                />
              )}
            {[
              'draft',
              'published',
              'accepted',
              'in_progress',
              'submitted',
              'reviewed',
            ].includes(task.status) && (
              <ActionButton
                action="cancel"
                busy={busy}
                label={t('missions.actions.cancel')}
                secondary
                onClick={() => void mutate('cancel')}
              />
            )}
          </div>
        )}
    </div>
  )

  return (
    <section className="auth-page couple-page mission-detail-page">
      <Link className="text-link" to="/missions">
        ← {t('missions.back')}
      </Link>
      <p className="eyebrow">LOVEOS · {t('missions.eyebrow')}</p>
      <div className="mission-detail-heading">
        <div>
          <span className="mission-status">
            {t(`missions.statuses.${task.status}`)}
          </span>
          <h1>{task.title}</h1>
          <p className="page-intro">{task.description}</p>
        </div>
        <span className="mission-category">
          {t(`missions.categories.${task.category}`)}
        </span>
      </div>
      {couplePaused && (
        <p className="mission-pause-note" role="status">
          {t('missions.paused')}
        </p>
      )}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <section className="settings-card couple-card mission-overview">
        <p>
          {t('missions.due')}:{' '}
          {new Date(`${task.due_on}T00:00:00`).toLocaleDateString(
            i18n.language,
          )}
        </p>
        <p>
          {t(`missions.difficulties.${task.difficulty}`)}
          {task.custom_difficulty ? ` · ${task.custom_difficulty}` : ''}
          {' · '}
          {t(`missions.priorities.${task.priority}`)}
        </p>
        <p>
          {t('missions.rewardSummary', {
            base: task.base_reward,
            bonus: task.bonus_reward,
          })}
        </p>
        {task.completion_requirements && (
          <div>
            <h2>{t('missions.requirements')}</h2>
            <p>{task.completion_requirements}</p>
          </div>
        )}
      </section>
      {taskChecklist.length > 0 && (
        <section className="settings-card couple-card">
          <h2>{t('missions.checklist')}</h2>
          <ul className="mission-checklist">
            {taskChecklist.map((item) => (
              <li key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={checklistOverrides[item.id] ?? item.is_complete}
                    disabled={
                      busy ||
                      !assignee ||
                      couplePaused ||
                      !['in_progress', 'revision_requested'].includes(
                        task.status,
                      )
                    }
                    onChange={(event) =>
                      void updateChecklist(item.id, event.target.checked)
                    }
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
      {task.status === 'extension_requested' && pendingExtension && (
        <section className="settings-card couple-card">
          <h2>{t('missions.extension')}</h2>
          <p>
            {t('missions.proposedDue')}:{' '}
            {new Date(
              `${pendingExtension.proposed_due_on}T00:00:00`,
            ).toLocaleDateString(i18n.language)}
          </p>
          <p>{pendingExtension.reason}</p>
          {!canManage && <p>{t('missions.extensionPending')}</p>}
        </section>
      )}
      <MissionForms
        busy={busy}
        task={task}
        couplePaused={couplePaused}
        creator={creator}
        assignee={assignee}
        notes={notes}
        setNotes={setNotes}
        explanation={explanation}
        setExplanation={setExplanation}
        feedback={feedback}
        setFeedback={setFeedback}
        scores={scores}
        setScores={setScores}
        bonus={bonus}
        setBonus={setBonus}
        extensionReason={extensionReason}
        setExtensionReason={setExtensionReason}
        proposedDue={proposedDue}
        setProposedDue={setProposedDue}
        submitWork={submitWork}
        submitReview={submitReview}
        submitExtension={submitExtension}
      />
      {taskActions}
      <details className="mission-templates love-quick-advanced" open={task.status === 'submitted' || task.status === 'reviewed' || task.status === 'disputed'}>
        <summary>{t('missions.timeline')} · {t('missions.submissions')}</summary>
        <MissionHistory history={taskHistory} userId={userId} />
        <MissionRecords workspace={workspace} task={task} />
      </details>
    </section>
  )
}

function MissionForms({
  busy,
  task,
  couplePaused,
  creator,
  assignee,
  notes,
  setNotes,
  explanation,
  setExplanation,
  feedback,
  setFeedback,
  scores,
  setScores,
  bonus,
  setBonus,
  extensionReason,
  setExtensionReason,
  proposedDue,
  setProposedDue,
  submitWork,
  submitReview,
  submitExtension,
}: {
  busy: boolean
  task: MissionTask
  couplePaused: boolean
  creator: boolean
  assignee: boolean
  notes: string
  setNotes: (value: string) => void
  explanation: string
  setExplanation: (value: string) => void
  feedback: string
  setFeedback: (value: string) => void
  scores: Record<string, number>
  setScores: (value: Record<string, number>) => void
  bonus: string
  setBonus: (value: string) => void
  extensionReason: string
  setExtensionReason: (value: string) => void
  proposedDue: string
  setProposedDue: (value: string) => void
  submitWork: (event: FormEvent<HTMLFormElement>) => void
  submitReview: (decision: 'approve' | 'request_revision') => Promise<void>
  submitExtension: (event: FormEvent<HTMLFormElement>) => Promise<void>
}) {
  const { t } = useTranslation()
  const [ratingTouched, setRatingTouched] = useState(false)
  const selectedStar = ratingTouched ? [1, 2, 3, 4, 5].find((star) => task.rating_criteria.every((c) => scores[c.key] === star * 20)) : undefined
  const dayAfterDue = new Date(`${task.due_on}T00:00:00Z`)
  dayAfterDue.setUTCDate(dayAfterDue.getUTCDate() + 1)
  const maySubmit =
    assignee && ['in_progress', 'revision_requested'].includes(task.status)
  const mayReview = creator && task.status === 'submitted' && !couplePaused
  const mayRequestExtension =
    assignee &&
    ['accepted', 'in_progress'].includes(task.status) &&
    !couplePaused
  return (
    <>
      {maySubmit && (
        <form
          className="settings-card couple-card mission-action-form"
          onSubmit={(event) => void submitWork(event)}
        >
          <h2>{t('missions.submitWork')}</h2>
          <label>
            {t('missions.submissionNotes')}
            <textarea
              required
              minLength={1}
              maxLength={4000}
              rows={4}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          <label>
            {t('missions.explanation')}
            <textarea
              maxLength={2000}
              rows={3}
              value={explanation}
              onChange={(event) => setExplanation(event.target.value)}
            />
          </label>
          <button className="auth-submit" disabled={busy} type="submit">
            {task.status === 'revision_requested'
              ? t('missions.actions.resubmit')
              : t('missions.submit')}
          </button>
        </form>
      )}
      {mayReview && (
        <section className="settings-card couple-card mission-action-form">
          <h2>{t('missions.rating')}</h2>
          <p className="love-quick-hint">{t('missions.quick.ratingHint')}</p>
          <div className="love-quick-stars" role="group" aria-label={t('missions.rating')}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button key={star} type="button" aria-label={t('missions.quick.stars', { count: star })}
                aria-pressed={selectedStar === star} disabled={busy}
                onClick={() => {
                  setRatingTouched(true)
                  setScores(Object.fromEntries(task.rating_criteria.map((c) => [c.key, star * 20])))
                }}>
                {selectedStar && star <= selectedStar ? '★' : '☆'}
              </button>
            ))}
          </div>
          <details className="mission-templates love-quick-advanced">
            <summary>{t('missions.quick.advancedRating')}</summary>
            <div className="love-quick-fields">
          {task.rating_criteria.map((criterion) => (
            <label key={criterion.key}>
              {t(`missions.criteria.${criterion.key}`, {
                defaultValue: criterion.label,
              })}{' '}
              · {criterion.weight}%
              <input
                type="number"
                min={0}
                max={100}
                value={scores[criterion.key] ?? 80}
                onChange={(event) => {
                  setRatingTouched(true)
                  setScores({ ...scores, [criterion.key]: Number(event.target.value) })
                }}
              />
            </label>
          ))}
            </div>
          </details>
          <label>
            {t('missions.feedback')}
            <textarea
              maxLength={2000}
              rows={3}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
            />
          </label>
          <label>
            {t('missions.bonusAwarded')}
            <input
              type="number"
              min={0}
              max={task.bonus_reward}
              value={bonus}
              onChange={(event) => setBonus(event.target.value)}
            />
          </label>
          <div className="mission-actions">
            <button
              className="auth-submit"
              disabled={busy || !ratingTouched || task.rating_criteria.some((c) => !Number.isInteger(scores[c.key]) || scores[c.key] < 0 || scores[c.key] > 100) || !Number.isInteger(Number(bonus)) || Number(bonus) < 0 || Number(bonus) > task.bonus_reward}
              onClick={() => void submitReview('approve')}
              type="button"
            >
              {t('missions.approve')}
            </button>
            <button
              className="auth-link-button"
              disabled={busy || !feedback.trim()}
              onClick={() => void submitReview('request_revision')}
              type="button"
            >
              {t('missions.requestRevision')}
            </button>
          </div>
        </section>
      )}
      {mayRequestExtension && (
        <form
          className="settings-card couple-card mission-action-form"
          onSubmit={(event) => void submitExtension(event)}
        >
          <h2>{t('missions.extension')}</h2>
          <label>
            {t('missions.proposedDue')}
            <input
              name="mission-extension-date"
              type="date"
              required
              min={dayAfterDue.toISOString().slice(0, 10)}
              value={proposedDue}
              onChange={(event) => setProposedDue(event.target.value)}
            />
          </label>
          <label>
            {t('missions.extensionReason')}
            <textarea
              required
              maxLength={1000}
              rows={3}
              value={extensionReason}
              onChange={(event) => setExtensionReason(event.target.value)}
            />
          </label>
          <button className="auth-link-button" disabled={busy} type="submit">
            {t('missions.requestExtension')}
          </button>
        </form>
      )}
    </>
  )
}

function ActionButton({
  action,
  busy,
  label,
  secondary = false,
  onClick,
}: {
  action: string
  busy: boolean
  label: string
  secondary?: boolean
  onClick: () => void
}) {
  return (
    <button
      className={secondary ? 'auth-link-button' : 'auth-submit'}
      disabled={busy}
      onClick={onClick}
      type="button"
      data-action={action}
    >
      {label}
    </button>
  )
}

function MissionHistory({
  history,
  userId,
}: {
  history: MissionWorkspace['history']
  userId: string
}) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  async function refreshHistory() {
    setBusy(true)
    try {
      await queryClient.invalidateQueries({ queryKey: ['missions'] })
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="settings-card couple-card">
      <h2>{t('missions.timeline')}</h2>
      {history.length === 0 ? (
        <p>{t('missions.noHistory')}</p>
      ) : (
        <ol className="mission-history">
          {history.map((item) => (
            <li key={item.id}>
              <span>{t(`missions.actions.${item.action}`)}</span>
              <small>
                {item.actor_id === userId
                  ? t('missions.actorMe')
                  : t('missions.actorPartner')}{' '}
                · {new Date(item.created_at).toLocaleString(i18n.language)}
              </small>
            </li>
          ))}
        </ol>
      )}
      {busy && <span role="status">{t('missions.loading')}</span>}
      <button
        className="auth-link-button"
        disabled={busy}
        onClick={() => void refreshHistory()}
        type="button"
      >
        {t('missions.refresh')}
      </button>
    </section>
  )
}

function MissionRecords({
  workspace,
  task,
}: {
  workspace: MissionWorkspace
  task: MissionTask
}) {
  const { t, i18n } = useTranslation()
  const submissions = workspace.submissions.filter(
    (item) => item.task_id === task.id,
  )
  const reviews = workspace.reviews.filter((item) => item.task_id === task.id)
  const extensions = workspace.extensions.filter(
    (item) => item.task_id === task.id,
  )
  const disputes = workspace.disputes.filter((item) => item.task_id === task.id)
  return (
    <>
      <section className="settings-card couple-card">
        <h2>{t('missions.submissions')}</h2>
        {submissions.length === 0 ? (
          <p>{t('missions.noSubmissions')}</p>
        ) : (
          submissions.map((submission) => (
            <article className="mission-record" key={submission.id}>
              <small>
                {new Date(submission.created_at).toLocaleString(i18n.language)}
              </small>
              <p>{submission.notes}</p>
              {submission.explanation && <p>{submission.explanation}</p>}
            </article>
          ))
        )}
      </section>
      {reviews.length > 0 && (
        <section className="settings-card couple-card">
          <h2>{t('missions.rating')}</h2>
          {reviews.map((review) => (
            <article className="mission-record" key={review.id}>
              {review.decision === 'approve' ? (
                <p>
                  {review.overall_score}/100 · {review.grade}
                </p>
              ) : (
                <p>{t('missions.requestRevision')}</p>
              )}
              {review.feedback && <p>{review.feedback}</p>}
            </article>
          ))}
        </section>
      )}
      {extensions.length > 0 && (
        <section className="settings-card couple-card">
          <h2>{t('missions.extension')}</h2>
          {extensions.map((extension) => (
            <article className="mission-record" key={extension.id}>
              <p>
                {t('missions.proposedDue')}:{' '}
                {new Date(
                  `${extension.proposed_due_on}T00:00:00`,
                ).toLocaleDateString(i18n.language)}
              </p>
              <p>{extension.reason}</p>
              <small>{t(`missions.recordStates.${extension.status}`)}</small>
            </article>
          ))}
        </section>
      )}
      {disputes.length > 0 && (
        <section className="settings-card couple-card">
          <h2>{t('missions.dispute')}</h2>
          {disputes.map((dispute) => (
            <article className="mission-record" key={dispute.id}>
              <p>{dispute.reason}</p>
              {dispute.resolution && <p>{dispute.resolution}</p>}
              <small>{t(`missions.recordStates.${dispute.state}`)}</small>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
