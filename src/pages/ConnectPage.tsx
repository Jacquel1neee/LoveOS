import { useTranslation } from 'react-i18next'

export function ConnectPage() {
  const { t } = useTranslation()

  return (
    <section className="feature-page">
      <p className="eyebrow">{t('connect.eyebrow')}</p>
      <h1>{t('connect.title')}</h1>
      <p className="page-intro">{t('connect.description')}</p>
    </section>
  )
}
