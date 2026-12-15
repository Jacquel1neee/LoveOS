import { useRef, useState } from 'react'
import { uxCopy } from '../locales/ux'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Heart, Leaf, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import { WalletSummary } from '../features/wallet/WalletSummary'
import { useMissions } from '../features/missions/useMissions'
import { MissionCreateForm } from '../features/missions/MissionCreateForm'
import { MissionSheet } from '../features/missions/MissionSheet'
import { QuickMissionReview } from '../features/missions/QuickMissionReview'
import { transitionMission, type MissionAction, type MissionTask } from '../features/missions/missionService'
import {
  daysTogether,
  nextAnniversary,
} from '../features/couple/relationshipDates'

export function HomePage() {
  const { t, i18n } = useTranslation()
  const copy = uxCopy(i18n.resolvedLanguage)
  const { client, session, loading } = useAuth()
  const coupleQuery = useCouple()
  if (client && loading) return <p role="status">{t('auth.loading')}</p>
  if (client && session) {
    if (!session.user.email_confirmed_at) {
      return <section className="settings-card love-home-state"><h1>{t('home.title')}</h1><Link className="auth-submit" to="/account">{t('auth.openAccount')}</Link></section>
    }
    if (coupleQuery.isError) {
      return <section className="settings-card love-home-state"><Heart size={32} aria-hidden="true" /><h1>{t('home.title')}</h1><p role="alert">{t('couple.error')}</p>{coupleQuery.error instanceof Error && /^LOVEOS_DATA:[a-z_]+:[A-Z0-9_]+$/.test(coupleQuery.error.message) && <small className="love-error-code">{coupleQuery.error.message}</small>}<button type="button" className="auth-submit" disabled={coupleQuery.isFetching} onClick={() => void coupleQuery.refetch()}>{copy.retry}</button><Link className="text-link" to="/account">{t('auth.openAccount')}</Link></section>
    }
    if (coupleQuery.isPending) return <p role="status">{t('auth.loading')}</p>
    if (coupleQuery.data?.couple) {
      return <ConnectedHome key={session.user.id + coupleQuery.data.couple.id} client={client} userId={session.user.id} />
    }
    return <section className="settings-card love-home-state"><Heart size={32} aria-hidden="true" /><h1>{copy.together}</h1><p>{t('missions.noCouple')}</p><Link className="auth-submit" to="/couple/invite">{t('missions.openCouple')}</Link><Link className="text-link" to="/account">{t('auth.openAccount')}</Link></section>
  }

  return (
    <div className="page-stack love-welcome-home">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">{t('home.eyebrow')}</p>
          <h1>{t('home.title')}</h1>
          <p className="page-intro">{t('home.intro')}</p>
        </div>
        <div className="date-chip">
          <span className="date-dot" />
          {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          }).format(new Date())}
        </div>
      </section>

      <section className="hero-card">
        <div className="hero-copy">
          <span className="hero-kicker">
            <Sparkles size={14} />
            {t('home.heroKicker')}
          </span>
          <h2>{t('home.heroTitle')}</h2>
          <p>{t('home.heroDescription')}</p>
          {client && <Link className="auth-submit love-welcome-cta" to="/account/sign-in">{t('auth.signIn')}</Link>}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="heart-glow">
            <Heart size={74} strokeWidth={1.2} fill="currentColor" />
          </div>
          <span className="sparkle sparkle-one">✦</span>
          <span className="sparkle sparkle-two">✧</span>
          <span className="sparkle sparkle-three">·</span>
        </div>
      </section>

      <section className="section-heading">
        <div>
          <p className="eyebrow">{t('home.nextChapter')}</p>
          <h2>{t('home.spaceTitle')}</h2>
        </div>
      </section>

      <section
        className="foundation-grid"
        aria-label={t('home.foundationTitle')}
      >
        <article className="foundation-card foundation-card-primary">
          <span className="foundation-icon icon-rose">
            <Heart size={18} />
          </span>
          <p className="card-overline">{t('home.cardOneLabel')}</p>
          <h3>{t('home.cardOneTitle')}</h3>
          <p className="card-description">{t('home.cardOneDescription')}</p>
          <Link className="text-link" to="/missions">
            {t('home.exploreMissions')} <ArrowUpRight size={15} />
          </Link>
        </article>
        <article className="foundation-card">
          <span className="foundation-icon icon-lilac">
            <Leaf size={18} />
          </span>
          <p className="card-overline">{t('home.cardTwoLabel')}</p>
          <h3>{t('home.cardTwoTitle')}</h3>
          <p className="card-description">{t('home.cardTwoDescription')}</p>
          <Link className="text-link" to="/repair">
            {t('home.discoverRepair')} <ArrowUpRight size={15} />
          </Link>
        </article>
      </section>

      <p className="honesty-note">
        <span className="note-dot" />
        {session ? t(import.meta.env.DEV ? 'auth.signedInNote' : 'auth.hostedSignedIn') : t('home.noAccountNote')}
      </p>
    </div>
  )
}

function CoupleSummary({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation()
  const query = useCouple()
  if (query.isError) return <p role="alert">{t('couple.error')}</p>
  if (!query.data?.couple) return null
  const { couple, displayName } = query.data
  const { settings, game } = query.data
  const partnerName =
    settings?.nickname_for_partner || couple.partner_name || '—'
  const days = daysTogether(couple.relationship_start_date)
  const anniversary = nextAnniversary(
    settings?.anniversary_date ?? couple.relationship_start_date,
  )
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, {
      dateStyle: 'medium',
    }).format(new Date(`${value}T00:00:00`))
  return (
    <section className={`settings-card couple-card${compact ? ' love-couple-compact' : ''}`}>
      <h2>{couple.couple_name}</h2>
      {compact ? <div className="love-couple-names"><span>{displayName ?? '—'}</span><Heart size={20} aria-hidden="true" /><span>{partnerName}</span></div> : <>
        <p>{t('couple.mine', { name: displayName ?? '—' })}</p>
        <p>{t('couple.partner', { name: partnerName })}</p>
      </>}
      {days === null ? (
        <p>{t('coupleModes.startDate')}</p>
      ) : (
        <p>{t('coupleModes.daysTogether', { days })}</p>
      )}
      <details className="love-quick-advanced" open={compact ? undefined : true}>
      <summary>{t('coupleModes.settings')}</summary>
      {anniversary ? (
        <p>
          {t('coupleModes.anniversary', {
            date: formatDate(anniversary.date),
            days: anniversary.days,
          })}
        </p>
      ) : (
        <p>{t('coupleModes.noAnniversary')}</p>
      )}
      <ModeBadges modes={couple.active_modes} />
      {game?.game_paused && <p>{t('coupleModes.gamePaused')}</p>}
      <div className="couple-dashboard-links">
        <Link className="text-link" to="/couple/settings">
          {t('coupleModes.settings')}
        </Link>
        <Link className="text-link" to="/couple/modes">
          {t('coupleModes.modes')}
        </Link>
        <Link className="text-link" to="/rewards">
          {t('market.title')}
        </Link>
      </div>
      <Link className="text-link" to="/couple/invite">
        {t('couple.open')} <ArrowUpRight size={15} />
      </Link>
      </details>
    </section>
  )
}

function ModeBadges({ modes }: { modes: string[] }) {
  const { t } = useTranslation()
  return (
    <div className="mode-badges">
      {modes.length ? (
        modes.map((mode) => (
          <span className="phase-pill" key={mode}>
            {t(`coupleModes.${mode}.name`)}
          </span>
        ))
      ) : (
        <span>{t('coupleModes.none')}</span>
      )}
    </div>
  )
}

function ConnectedHome({ client, userId }: { client: SupabaseClient; userId: string }) {
  const { t, i18n } = useTranslation()
  const copy = uxCopy(i18n.resolvedLanguage)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const enabled = !!couple && (couple.active_modes.includes('mission') || couple.active_modes.includes('rpg'))
  const query = useMissions(enabled ? couple?.id ?? null : null)
  const paused = coupleQuery.data?.game?.game_paused ?? false
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const lock = useRef(false)
  const tasks = query.data?.tasks.filter((task) =>
    (task.assigned_to === userId && ['published', 'accepted', 'in_progress', 'revision_requested', 'reviewed'].includes(task.status)) ||
    (task.created_by === userId && ['draft', 'submitted', 'reviewed', 'disputed'].includes(task.status))
  ) ?? []

  async function act(task: MissionTask, action: MissionAction | 'quick_submit', payload: Record<string, unknown> = {}) {
    if (busy || lock.current || !couple || !enabled || query.isError) return
    lock.current = true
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
        lock.current = false
        setBusy(false)
      }
    }
  }

  return (
    <div className="page-stack love-connected-home">
      <header className="welcome-row"><h1>{copy.together}</h1><Link className="text-link" to="/couple/settings">{t('coupleModes.settings')}</Link></header>
      <CoupleSummary compact />
      <WalletSummary />
      <div className="love-home-shortcuts">
        {enabled && !paused && !query.isError && query.data && couple ? (
          <button type="button" className="auth-submit" disabled={busy}
            onClick={() => { setError(''); setNotice(''); setCreating(true) }}>{t('missions.quick.sendShortcut')}</button>
        ) : <Link className="auth-submit" to="/missions">{t('missions.title')}</Link>}
        <Link className="love-home-link" to="/rewards">{t('market.title')}</Link>
      </div>
      {creating && enabled && !paused && !query.isError && query.data && couple && (
        <MissionSheet title={t('missions.createTitle')} busy={busy} onClose={() => setCreating(false)}>
          <MissionCreateForm client={client} partnerUserId={couple.partner_user_id} templates={query.data.templates}
            busy={busy} setBusy={setBusy} onCreated={async (taskId, published) => {
              await queryClient.invalidateQueries({ queryKey: ['missions'] })
              setCreating(false)
              if (published) setNotice(t('missions.quick.sent'))
              else navigate(`/missions/${taskId}`)
            }} />
        </MissionSheet>
      )}
      {notice && <p className="love-home-success" role="status">♡ {notice}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {paused && <p className="mission-pause-note" role="status">{t('missions.paused')}</p>}
      <section className="settings-card couple-card love-home-tasks">
        <div className="mission-page-heading"><h2>{t('missions.quick.next')}</h2><Link className="text-link" to="/missions">{t('missions.title')}</Link></div>
        {!enabled ? <p>{t('missions.noMode')}</p> : query.isPending ? <p role="status">{t('missions.loading')}</p> : query.isError ? <div className="love-home-state"><p role="alert">{t('missions.error')}</p><button className="secondary-button" type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>{copy.retry}</button></div> : tasks.length === 0 ? <p>{t('missions.quick.empty')}</p> : tasks.slice(0, 4).map((task) => {
          const creator = task.created_by === userId
          const assignee = task.assigned_to === userId
          const simple = !task.description.trim() && !task.completion_requirements.trim() && !query.data?.checklist.some((item) => item.task_id === task.id)
          const submission = query.data?.submissions.filter((item) => item.task_id === task.id).sort((a, b) => b.submission_number - a.submission_number)[0]
          return (
            <article className="love-home-action-card" key={task.id}>
              <Link className="love-home-task" to={`/missions/${task.id}`}>
                <span><strong>{task.title}</strong><small>{t(`missions.statuses.${task.status}`)} · {t(creator ? 'missions.createdByMe' : 'missions.assignedToMe')}</small></span>
                <span>{task.base_reward} LC <ArrowUpRight size={15} aria-hidden="true" /></span>
              </Link>
              <div className="love-quick-options">
                {assignee && task.status === 'published' && <>
                  {!paused && simple && <button className="auth-submit" type="button" disabled={busy} onClick={() => void act(task, 'accept')}>{t('missions.actions.accept')}</button>}
                  <button className="auth-link-button" type="button" disabled={busy} onClick={() => void act(task, 'decline')}>{t('missions.actions.decline')}</button>
                </>}
                {assignee && !paused && simple && ['accepted', 'in_progress'].includes(task.status) && (
                  <button className="auth-submit" type="button" disabled={busy} onClick={() => void act(task, 'quick_submit')}>{t('missions.quick.finish')}</button>
                )}
                {creator && !paused && task.status === 'draft' && <button className="auth-submit" type="button" disabled={busy} onClick={() => void act(task, 'publish')}>{t('missions.actions.publish')}</button>}
                {creator && !paused && task.status === 'reviewed' && <button className="auth-submit" type="button" disabled={busy} onClick={() => void act(task, 'complete')}>{t('missions.quick.settle')}</button>}
              </div>
              {creator && !paused && simple && task.status === 'submitted' && task.bonus_reward === 0 && submission && (
                <QuickMissionReview key={submission.id} task={task} submission={submission} busy={busy} onReview={(payload) => void act(task, 'review', payload)} />
              )}
            </article>
          )
        })}
      </section>
      <div className="love-home-shortcuts">
        <Link className="love-home-link" to="/challenges">{t('challenges.title')}</Link>
        <Link className="love-home-link" to="/repair">{t('home.discoverRepair')}</Link>
      </div>
      <details className="settings-card couple-card love-quick-advanced">
        <summary>{t('missions.quick.more')}</summary>
        <div className="love-home-shortcuts">
          {([['/account', 'auth.openAccount'], ['/couple/invite', 'couple.open'], ['/wallet', 'wallet.title'], ['/inventory', 'inventory.title'], ['/gifts', 'gifts.title'], ['/rules', 'rules.title'], ['/deductions', 'deductions.title']] as const).map(([path, key]) => <Link key={path} className="love-home-link" to={path}>{t(key)}</Link>)}
        </div>
      </details>
    </div>
  )
}
