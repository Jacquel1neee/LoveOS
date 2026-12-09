import { ListChecks } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FeaturePage } from './FeaturePage'

export function MissionsPage() {
  const { t } = useTranslation()

  return (
    <FeaturePage
      eyebrow={t('missions.eyebrow')}
      title={t('missions.title')}
      description={t('missions.description')}
      icon={ListChecks}
      phase={t('feature.phaseThree')}
    />
  )
}
