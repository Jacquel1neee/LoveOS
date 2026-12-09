import { HeartHandshake } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FeaturePage } from './FeaturePage'

export function RepairPage() {
  const { t } = useTranslation()

  return (
    <FeaturePage
      eyebrow={t('repair.eyebrow')}
      title={t('repair.title')}
      description={t('repair.description')}
      icon={HeartHandshake}
      phase={t('feature.phaseFive')}
    />
  )
}
