import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { MissionCreateForm } from '../features/missions/MissionCreateForm'
import {
  expireOverdueMissions,
  type MissionTask,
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
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const missionsQuery = useMissions(couple?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  if (coupleQuery.isPending) return <p role="status">{t('auth.loading')}</p>
  if (coupleQuery.isError || !coupleQuery.data)
    return <p role="alert">{t('couple.error')}</p>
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
    return <p role="alert">{t('missions.error')}</p>

  const workspace = missionsQuery.data
  const canManage = !couple.permission_lead || couple.permission_lead === userId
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
    (task) => statusFilter === 'all' || task.status === statusFilter,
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
          {t('missions.notManager')}
        </p>
      )}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <section className="mission-stats" aria-label={t('missions.stats')}>
        {stats.map((stat) => (
          <article className="mission-stat" key={stat.key}>
            <span>{t(`missions.${stat.key}`)}</span>
            <strong>{stat.value}</strong>
          </article>
        ))}
      </section>
      {canManage && (
        <button
          className="auth-submit mission-create-toggle"
          type="button"
          onClick={() => setCreating((current) => !current)}
          aria-expanded={creating}
        >
          {t(creating ? 'missions.cancel' : 'missions.create')}
        </button>
      )}
      {creating && canManage && (
        <MissionCreateForm
          client={client}
          partnerUserId={couple.partner_user_id}
          templates={workspace.templates}
          busy={busy}
          setBusy={setBusy}
          onCreated={async (taskId) => {
            await queryClient.invalidateQueries({ queryKey: ['missions'] })
            navigate(`/missions/${taskId}`)
          }}
        />
      )}
      <section className="settings-card couple-card mission-list-section">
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
              <MissionCard key={task.id} task={task} userId={userId} />
            ))}
          </div>
        )}
      </section>
    </section>
  )
}

function MissionCard({ task, userId }: { task: MissionTask; userId: string }) {
  const { t, i18n } = useTranslation()
  const roleKey =
    task.created_by === userId
      ? 'missions.createdByMe'
      : 'missions.assignedToMe'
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
      <Link className="text-link" to={`/missions/${task.id}`}>
        {t('missions.openTask')}
      </Link>
    </article>
  )
}
