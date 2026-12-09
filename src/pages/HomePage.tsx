import { ArrowUpRight, Heart, Leaf, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'

export function HomePage() {
  const { t } = useTranslation()
  const { client, session } = useAuth()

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
        {session ? t('auth.signedInNote') : t('home.noAccountNote')}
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
    </div>
  )
}
