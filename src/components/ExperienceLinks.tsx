import { Coins, Gift, Heart, HeartHandshake, Settings, Sparkles, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { uxCopy } from '../locales/ux'

const groups = {
  '/connect': [
    { path: '/challenges', key: 'challenges.title', Icon: Sparkles },
    { path: '/gifts', key: 'gifts.title', Icon: Gift },
    { path: '/repair', key: 'home.discoverRepair', Icon: HeartHandshake },
    { path: '/couple/invite', key: 'couple.open', Icon: Heart },
  ],
  '/profile': [
    { path: '/account', key: 'auth.openAccount', Icon: UserRound },
    { path: '/couple/settings', key: 'coupleModes.settings', Icon: Settings },
    { path: '/couple/modes', key: 'coupleModes.modes', Icon: Heart },
    { path: '/inventory', key: 'inventory.title', Icon: Gift },
  ],
  '/rewards': [
    { path: '/inventory', key: 'inventory.title', Icon: Gift },
    { path: '/wallet', key: 'wallet.title', Icon: Coins },
  ],
  '/wallet': [
    { path: '/rewards', key: 'market.title', Icon: Gift },
    { path: '/inventory', key: 'inventory.title', Icon: Heart },
  ],
} as const

export function ExperienceLinks() {
  const { t, i18n } = useTranslation()
  const { client, session, loading } = useAuth()
  const { pathname } = useLocation()
  if (!client || loading || !session?.user.email_confirmed_at || !Object.prototype.hasOwnProperty.call(groups, pathname)) return null
  const items = groups[pathname as keyof typeof groups]
  return <nav className="love-experience-links" aria-label={uxCopy(i18n.resolvedLanguage).shortcuts}>
    {items.map(({ path, key, Icon }) => <Link className="love-experience-link" key={path} to={path}><Icon size={19} aria-hidden="true" /><span>{t(key)}</span></Link>)}
  </nav>
}
