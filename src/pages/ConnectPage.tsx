import { HeartHandshake } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FeaturePage } from './FeaturePage'

export function ConnectPage() {
  const { t } = useTranslation()

  return (
    <FeaturePage
      eyebrow={t('connect.eyebrow')}
      title={t('connect.title')}
      description={t('connect.description')}
      icon={HeartHandshake}
      phase={t('feature.phaseTwo')}
    />
  )
}
