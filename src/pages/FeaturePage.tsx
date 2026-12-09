import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

type FeaturePageProps = {
  eyebrow: string
  title: string
  description: string
  icon: LucideIcon
  phase: string
}

export function FeaturePage({
  eyebrow,
  title,
  description,
  icon: Icon,
  phase,
}: FeaturePageProps) {
  const { t } = useTranslation()

  return (
    <section className="feature-page">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p className="page-intro">{description}</p>
      <div className="feature-empty-state">
        <span className="empty-art">
          <Icon size={29} strokeWidth={1.5} />
          <span className="empty-art-sparkle">✦</span>
        </span>
        <span className="phase-pill">{phase}</span>
        <h2>{t('feature.notAvailableTitle')}</h2>
        <p>{t('feature.notAvailableDescription')}</p>
      </div>
    </section>
  )
}
