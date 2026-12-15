import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { contact, kinds, legalCopy, legalLocale, type PolicyKind } from './legalCopy'

function useLegalCopy() {
  const { i18n } = useTranslation()
  const locale = legalLocale(i18n.resolvedLanguage || i18n.language)
  return { locale, copy: legalCopy[locale] }
}

export function LegalLinks() {
  const { locale, copy } = useLegalCopy()
  return (
    <nav className="settings-card legal-link-card" lang={locale} aria-label={copy.title}>
      <h2><Link className="text-link" to="/legal">{copy.title}</Link></h2>
      <div className="legal-link-grid">
        {kinds.map((kind) => (
          <Link key={kind} className="text-link" to={`/legal/${kind}`}>
            {copy.policies[kind].title}
          </Link>
        ))}
      </div>
      <p className="legal-contact">{copy.contact}: <a className="text-link" href={`mailto:${contact}`}>{contact}</a></p>
    </nav>
  )
}

export function LegalPage({ kind }: { kind?: PolicyKind }) {
  const { locale, copy } = useLegalCopy()
  const policy = kind ? copy.policies[kind] : undefined
  return (
    <div className="page-stack" lang={locale}>
      <p className="eyebrow">LOVEOS · {copy.language}</p>
      <h1>{policy?.title ?? copy.title}</h1>
      <p className="page-intro">{copy.notice}</p>
      {policy ? (
        <>
          <article className="settings-card">
            {policy.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            <p>{copy.contact}: <a className="text-link" href={`mailto:${contact}`}>{contact}</a></p>
          </article>
          <Link className="text-link" to="/legal">{copy.back}</Link>
        </>
      ) : <LegalLinks />}
    </div>
  )
}
