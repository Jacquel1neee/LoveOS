import { ArrowUpRight, Heart, Leaf, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import { WalletSummary } from '../features/wallet/WalletSummary'
import { useMissions } from '../features/missions/useMissions'
import {
  daysTogether,
  nextAnniversary,
} from '../features/couple/relationshipDates'

export function HomePage() {
  const { t } = useTranslation()
  const { client, session } = useAuth()
  const coupleQuery = useCouple()
  if (session?.user.email_confirmed_at && coupleQuery.data?.couple) {
    return <ConnectedHome userId={session.user.id} />
  }

  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">{t('home.eyebrow')}</p>
          <h1>{t('home.title')}</h1>
          <p className="page-intro">{t('home.intro')}</p>
        </div>
        <div className="date-chip">
          <span className="date-dot" />
          {new Intl.DateTimeFormat(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          }).format(new Date())}
        </div>
      </section>

      {session && <CoupleSummary />}
      <WalletSummary />

      <section className="hero-card">
        <div className="hero-copy">
          <span className="hero-kicker">
            <Sparkles size={14} />
            {t('home.heroKicker')}
          </span>
          <h2>{t('home.heroTitle')}</h2>
          <p>{t('home.heroDescription')}</p>
          <div className="hero-status">
            <span className="status-check">
              <Heart size={13} fill="currentColor" />
            </span>
            <span>{t('shell.foundationReady')}</span>
          </div>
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
        <span className="hero-index">01 / 05</span>
      </section>

      <section className="section-heading">
        <div>
          <p className="eyebrow">{t('home.nextChapter')}</p>
          <h2>{t('home.spaceTitle')}</h2>
        </div>
        <span className="phase-pill">{t('home.phaseOne')}</span>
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
      {client && (
        <Link
          className="text-link"
          to={session ? '/account' : '/account/sign-in'}
        >
          {session ? t('auth.openAccount') : t('auth.signIn')}
          <ArrowUpRight size={15} />
        </Link>
      )}
      {client && session && (
        <>
          <Link className="text-link" to="/couple/invite">
            {t('couple.open')} <ArrowUpRight size={15} />
          </Link>
          <Link className="text-link" to="/wallet">
            {t('wallet.title')} <ArrowUpRight size={15} />
          </Link>
          <Link className="text-link" to="/rewards">
            {t('market.title')} <ArrowUpRight size={15} />
          </Link>
          <Link className="text-link" to="/inventory">
            {t('inventory.title')} <ArrowUpRight size={15} />
          </Link>
          <Link className="text-link" to="/gifts">
            {t('gifts.title')} <ArrowUpRight size={15} />
          </Link>
          <Link className="text-link" to="/rules">
            {t('rules.title')} <ArrowUpRight size={15} />
          </Link>
          <Link className="text-link" to="/deductions">
            {t('deductions.title')} <ArrowUpRight size={15} />
          </Link>
          <Link className="text-link" to="/challenges">
            {t('challenges.title')} <ArrowUpRight size={15} />
          </Link>
        </>
      )}
    </div>
  )
}

function CoupleSummary() {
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
    <section className="settings-card couple-card">
      <h2>{couple.couple_name}</h2>
      <p>{t('couple.mine', { name: displayName ?? '—' })}</p>
      <p>{t('couple.partner', { name: partnerName })}</p>
      {days === null ? (
        <p>{t('coupleModes.startDate')}</p>
      ) : (
        <p>{t('coupleModes.daysTogether', { days })}</p>
      )}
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

function ConnectedHome({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const enabled = !!couple && (couple.active_modes.includes('mission') || couple.active_modes.includes('rpg'))
  const query = useMissions(enabled ? couple?.id ?? null : null)
  const paused = coupleQuery.data?.game?.game_paused ?? false
  const canCreate = !!couple && (!couple.permission_lead || couple.permission_lead === userId)
  const tasks = query.data?.tasks.filter((task) =>
    (task.assigned_to === userId && ['published', 'accepted', 'in_progress', 'revision_requested'].includes(task.status)) ||
    (task.created_by === userId && ['draft', 'submitted', 'reviewed', 'disputed'].includes(task.status))
  ) ?? []
  return (
    <div className="page-stack love-connected-home">
      <header className="welcome-row"><div><p className="eyebrow">LOVEOS ♡</p><h1>{t('home.title')}</h1></div></header>
      <CoupleSummary />
      <WalletSummary />
      <div className="love-home-shortcuts">
        <Link className="auth-submit" to={enabled && canCreate && !paused ? '/missions?new=1' : '/missions'}>{t(enabled && canCreate && !paused ? 'missions.quick.sendShortcut' : 'missions.title')}</Link>
        <Link className="love-home-link" to="/rewards">{t('market.title')}</Link>
        <Link className="love-home-link" to="/challenges">{t('challenges.title')}</Link>
        <Link className="love-home-link" to="/repair">{t('home.discoverRepair')}</Link>
      </div>
      <section className="settings-card couple-card love-home-tasks">
        <div className="mission-page-heading"><h2>{t('missions.quick.next')}</h2><Link className="text-link" to="/missions">{t('missions.title')}</Link></div>
        {!enabled ? <p>{t('missions.noMode')}</p> : query.isPending ? <p role="status">{t('missions.loading')}</p> : query.isError ? <p role="alert">{t('missions.error')}</p> : tasks.length === 0 ? <p>{t('missions.quick.empty')}</p> : tasks.slice(0, 4).map((task) => (
          <Link className="love-home-task" key={task.id} to={`/missions/${task.id}`}>
            <span><strong>{task.title}</strong><small>{t(`missions.statuses.${task.status}`)} · {t(task.created_by === userId ? 'missions.createdByMe' : 'missions.assignedToMe')}</small></span>
            <span>{task.base_reward} LC <ArrowUpRight size={15} aria-hidden="true" /></span>
          </Link>
        ))}
      </section>
      <details className="settings-card couple-card love-quick-advanced">
        <summary>{t('missions.quick.more')}</summary>
        <div className="love-home-shortcuts">
          {([['/account', 'auth.openAccount'], ['/couple/invite', 'couple.open'], ['/wallet', 'wallet.title'], ['/inventory', 'inventory.title'], ['/gifts', 'gifts.title'], ['/rules', 'rules.title'], ['/deductions', 'deductions.title']] as const).map(([path, key]) => <Link key={path} className="love-home-link" to={path}>{t(key)}</Link>)}
        </div>
      </details>
    </div>
  )
}
