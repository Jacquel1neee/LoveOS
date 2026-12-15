import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { MissionCreateForm } from '../features/missions/MissionCreateForm'
import { MissionSheet } from '../features/missions/MissionSheet'
import { QuickMissionReview } from '../features/missions/QuickMissionReview'
import { uxCopy } from '../locales/ux'
import {
  expireOverdueMissions,
  transitionMission,
  type MissionAction,
  type MissionTask,
  type MissionSubmission,
} from '../features/missions/missionService'
import { useMissions } from '../features/missions/useMissions'
import { useCouple } from '../features/couple/useCouple'

export function MissionsPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('missions.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('missions.title')}</h1>
        <p>{t('missions.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  }
  return (
    <MissionsWorkspace
      client={client}
      userId={session.user.id}
      key={session.user.id}
    />
  )
}

function MissionsWorkspace({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { t, i18n } = useTranslation()
  const copy = uxCopy(i18n.resolvedLanguage)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const missionsQuery = useMissions(couple?.id ?? null)
  const [params] = useSearchParams()
  const [creating, setCreating] = useState(() => params.get('new') === '1')
  const [direction, setDirection] = useState<'all' | 'mine' | 'sent'>('all')
  const [notice, setNotice] = useState('')
  const actionLock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  if (coupleQuery.isPending) return <p role="status">{t('auth.loading')}</p>
  if (coupleQuery.isError || !coupleQuery.data)
    return <section className="settings-card love-home-state"><p role="alert">{t('couple.error')}</p><button type="button" className="secondary-button" disabled={coupleQuery.isFetching} onClick={() => void coupleQuery.refetch()}>{copy.retry}</button></section>
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <p className="eyebrow">LOVEOS · {t('missions.eyebrow')}</p>
        <h1>{t('missions.title')}</h1>
        <p className="page-intro">{t('missions.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">
          {t('missions.openCouple')}
        </Link>
      </section>
    )
  }
  const missionMode =
    couple.active_modes.includes('mission') ||
    couple.active_modes.includes('rpg')
  if (!missionMode) {
    return (
      <section className="auth-page couple-page">
        <p className="eyebrow">LOVEOS · {t('missions.eyebrow')}</p>
        <h1>{t('missions.title')}</h1>
        <p className="page-intro">{t('missions.noMode')}</p>
        <Link className="text-link" to="/couple/modes">
          {t('missions.openModes')}
        </Link>
      </section>
    )
  }
  if (missionsQuery.isPending)
    return <p role="status">{t('missions.loading')}</p>
  if (missionsQuery.isError || !missionsQuery.data)
    return <section className="settings-card love-home-state"><p role="alert">{t('missions.error')}</p><button type="button" className="secondary-button" disabled={missionsQuery.isFetching} onClick={() => void missionsQuery.refetch()}>{copy.retry}</button></section>

  const workspace = missionsQuery.data
  const canManage = Boolean(couple)
  const paused = coupleQuery.data.game?.game_paused ?? false
  const activeStatuses = new Set([
    'published',
    'accepted',
    'in_progress',
    'submitted',
    'reviewed',
    'paused',
    'extension_requested',
    'revision_requested',
    'disputed',
  ])
  const filteredTasks = workspace.tasks.filter(
    (task) => (statusFilter === 'all' || task.status === statusFilter) &&
      (direction === 'all' || (direction === 'mine' ? task.assigned_to === userId : task.created_by === userId)),
  )
  const stats = [
    { key: 'total', value: workspace.tasks.length },
    {
      key: 'active',
      value: workspace.tasks.filter((task) => activeStatuses.has(task.status))
        .length,
    },
    {
      key: 'completed',
      value: workspace.tasks.filter((task) => task.status === 'completed')
        .length,
    },
  ]

  async function quickAction(task: MissionTask, action: MissionAction | 'quick_submit', payload: Record<string, unknown> = {}) {
    if (busy || actionLock.current) return
    actionLock.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (action === 'quick_submit') {
        if (task.status === 'accepted') await transitionMission(client, task.id, 'start')
        await transitionMission(client, task.id, 'submit', { notes: t('missions.quick.doneNote') })
      } else {
        await transitionMission(client, task.id, action, payload)
      }
      setNotice(t('missions.quick.updated'))
    } catch {
      setError(t('missions.quick.actionUncertain'))
    } finally {
      try {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['missions'] }),
          queryClient.invalidateQueries({ queryKey: ['wallet-overview'] }),
          queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] }),
        ])
      } finally {
        actionLock.current = false
        setBusy(false)
      }
    }
  }

  async function refresh() {
    setBusy(true)
    setError('')
    try {
      await expireOverdueMissions(client)
      await queryClient.invalidateQueries({ queryKey: ['missions'] })
    } catch {
      setError(t('missions.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-page couple-page missions-page">
      <p className="eyebrow">LOVEOS · {t('missions.eyebrow')}</p>
      <div className="mission-page-heading">
        <div>
          <h1>{t('missions.title')}</h1>
          <p className="page-intro">{t('missions.intro')}</p>
        </div>
        <button
          className="auth-link-button mission-refresh"
          disabled={busy}
          onClick={() => void refresh()}
          type="button"
        >
          {busy ? t('missions.refreshing') : t('missions.refresh')}
        </button>
      </div>
      {coupleQuery.data.game?.game_paused && (
        <p className="mission-pause-note" role="status">
          {t('missions.paused')}
        </p>
      )}
      {!canManage && (
        <p className="mission-note" role="status">
          {t('missions.notManager')}{' '}
          <Link className="text-link" to="/couple/modes">{t('missions.openModes')}</Link>
        </p>
      )}
      {notice && <p role="status" className="love-quick-hint">{notice}</p>}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <details className="love-quick-advanced love-mission-stats"><summary>{t('missions.stats')}</summary>
      <section className="mission-stats" aria-label={t('missions.stats')}>
        {stats.map((stat) => (
          <article className="mission-stat" key={stat.key}>
            <span>{t(`missions.${stat.key}`)}</span>
            <strong>{stat.value}</strong>
          </article>
        ))}
      </section>
      </details>
      {canManage && !paused && (
        <button
          className="auth-submit mission-create-toggle"
          type="button"
          disabled={busy}
          onClick={() => setCreating((current) => !current)}
          aria-expanded={creating}
        >
          {t(creating ? 'missions.cancel' : 'missions.create')}
        </button>
      )}
      {creating && canManage && !paused && (
        <MissionSheet title={t('missions.createTitle')} busy={busy} onClose={() => setCreating(false)}>
        <MissionCreateForm
          client={client}
          partnerUserId={couple.partner_user_id}
          templates={workspace.templates}
          busy={busy}
          setBusy={setBusy}
          onCreated={async (taskId, published) => {
            await queryClient.invalidateQueries({ queryKey: ['missions'] })
            setCreating(false)
            if (published) setNotice(t('missions.quick.sent'))
            else navigate(`/missions/${taskId}`)
          }}
        />
        </MissionSheet>
      )}
      <section className="settings-card couple-card mission-list-section">
        <div className="love-quick-options" role="group" aria-label={t('missions.filter')}>
          {(['all', 'mine', 'sent'] as const).map((value) => (
            <button key={value} type="button" className="love-quick-chip"
              aria-pressed={direction === value} onClick={() => setDirection(value)}>
              {t(`missions.quick.${value === 'sent' ? 'sentTab' : value}`)}
            </button>
          ))}
        </div>
        <div className="mission-list-heading">
          <h2>{t('missions.total')}</h2>
          <label>
            {t('missions.filter')}
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">{t('missions.allStatuses')}</option>
              {[
                'draft',
                'published',
                'accepted',
                'in_progress',
                'submitted',
                'reviewed',
                'completed',
                'declined',
                'cancelled',
                'expired',
                'paused',
                'extension_requested',
                'revision_requested',
                'disputed',
              ].map((status) => (
                <option value={status} key={status}>
                  {t(`missions.statuses.${status}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {filteredTasks.length === 0 ? (
          <p>{t('missions.noTasks')}</p>
        ) : (
          <div className="mission-task-list">
            {filteredTasks.map((task) => (
              <MissionCard key={task.id} task={task} userId={userId}
                busy={busy} paused={paused} canManage={canManage}
                hasChecklist={workspace.checklist.some((item) => item.task_id === task.id)}
                submission={workspace.submissions.filter((item) => item.task_id === task.id).sort((a, b) => b.submission_number - a.submission_number)[0]}
                onAction={(action, payload) => void quickAction(task, action, payload)} />
            ))}
          </div>
        )}
      </section>
    </section>
  )
}

function MissionCard({ task, userId, busy, paused, canManage, hasChecklist, submission, onAction }: {
  task: MissionTask; userId: string; busy: boolean; paused: boolean; canManage: boolean;
  hasChecklist: boolean; submission?: MissionSubmission; onAction: (action: MissionAction | 'quick_submit', payload?: Record<string, unknown>) => void
}) {
  const { t, i18n } = useTranslation()
  const roleKey =
    task.created_by === userId
      ? 'missions.createdByMe'
      : 'missions.assignedToMe'
  const assignee = task.assigned_to === userId
  const creator = task.created_by === userId
  const simple = !hasChecklist && !task.completion_requirements.trim() && !task.description.trim()
  return (
    <article className="mission-task-card">
      <div className="mission-task-card-heading">
        <div>
          <span className="mission-status">
            {t(`missions.statuses.${task.status}`)}
          </span>
          <h3>{task.title}</h3>
        </div>
        <span className="mission-category">
          {t(`missions.categories.${task.category}`)}
        </span>
      </div>
      <p>{t(roleKey)}</p>
      <p className="mission-task-meta">
        {t('missions.due')}:{' '}
        {new Date(`${task.due_on}T00:00:00`).toLocaleDateString(i18n.language)}
        {' · '}
        {t('missions.rewardSummary', {
          base: task.base_reward,
          bonus: task.bonus_reward,
        })}
      </p>
      <div className="love-quick-options">
        {assignee && task.status === 'published' && (
          <>
            {!paused && simple && <button type="button" disabled={busy} className="auth-submit" onClick={() => onAction('accept')}>{t('missions.actions.accept')}</button>}
            <button type="button" disabled={busy} className="auth-link-button" onClick={() => onAction('decline')}>{t('missions.actions.decline')}</button>
          </>
        )}
        {assignee && !paused && simple && ['accepted', 'in_progress'].includes(task.status) && (
          <button type="button" disabled={busy} className="auth-submit" onClick={() => onAction('quick_submit')}>{t('missions.quick.finish')}</button>
        )}
        {creator && canManage && !paused && task.status === 'draft' && (
          <button type="button" disabled={busy} className="auth-submit" onClick={() => onAction('publish')}>{t('missions.actions.publish')}</button>
        )}
        {creator && canManage && !paused && task.status === 'reviewed' && (
          <button type="button" disabled={busy} className="auth-submit" onClick={() => onAction('complete')}>{t('missions.quick.settle')}</button>
        )}
        <Link className="text-link" to={`/missions/${task.id}`}>
          {creator && canManage && task.status === 'submitted' && !paused ? t('missions.rating') : t('missions.openTask')}
        </Link>
      </div>
      {creator && canManage && !paused && simple && task.status === 'submitted' && task.bonus_reward === 0 && submission && (
        <QuickMissionReview key={submission.id} task={task} submission={submission} busy={busy} onReview={(payload) => onAction('review', payload)} />
      )}
    </article>
  )
}
