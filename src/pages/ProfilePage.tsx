import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  usePreferencesStore,
  type ThemePreference,
} from '../stores/preferences'

const themeOptions: {
  value: ThemePreference
  icon: typeof Sun
  key: string
}[] = [
  { value: 'system', icon: Monitor, key: 'settings.themeSystem' },
  { value: 'light', icon: Sun, key: 'settings.themeLight' },
  { value: 'dark', icon: Moon, key: 'settings.themeDark' },
]

export function ProfilePage() {
  const { t } = useTranslation()
  const theme = usePreferencesStore((state) => state.theme)
  const setTheme = usePreferencesStore((state) => state.setTheme)

  return (
    <div className="page-stack profile-page">
      <div>
        <p className="eyebrow">{t('profile.eyebrow')}</p>
        <h1>{t('profile.title')}</h1>
        <p className="page-intro">{t('profile.description')}</p>
      </div>

      <section className="settings-card">
        <div className="settings-heading">
          <span className="foundation-icon icon-rose">
            <Sun size={18} />
          </span>
          <div>
            <h2>{t('settings.appearance')}</h2>
            <p>{t('settings.appearanceDescription')}</p>
          </div>
        </div>
        <div
          className="theme-options"
          role="group"
          aria-label={t('settings.theme')}
        >
          {themeOptions.map(({ value, icon: Icon, key }) => (
            <button
              type="button"
              key={value}
              aria-pressed={theme === value}
              className={`theme-option${theme === value ? ' is-selected' : ''}`}
              onClick={() => setTheme(value)}
            >
              <Icon size={17} />
              <span>{t(key)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="profile-status-card">
        <span className="status-check">
          <span />
        </span>
        <div>
          <h2>{t('profile.statusTitle')}</h2>
          <p>{t('profile.statusDescription')}</p>
        </div>
        <span className="phase-pill">{t('home.phaseOne')}</span>
      </section>
    </div>
  )
}
