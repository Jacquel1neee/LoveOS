import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'
import { AgeAdmissionGate } from '../features/auth/AgeAdmissionGate'
import { ChevronDown, Heart, Monitor, Moon, Sun } from 'lucide-react'
import { primaryTabs } from '../config/navigation'
import { UpdateNotice } from '../components/UpdateNotice'
import { ExperienceLinks } from '../components/ExperienceLinks'
import i18n from '../locales/i18n'
import { usePreferencesStore } from '../stores/preferences'

function useAppliedTheme() {
  const theme = usePreferencesStore((state) => state.theme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const activeTheme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = activeTheme
      document.documentElement.style.colorScheme = activeTheme
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
          'content',
          activeTheme === 'dark' ? '#1d1a1d' : '#f7f5f4',
        )
    }

    applyTheme()
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [theme])
}

export function AppLayout() {
  const { t, i18n: translator } = useTranslation()
  const theme = usePreferencesStore((state) => state.theme)
  const setTheme = usePreferencesStore((state) => state.setTheme)
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false)
  useAppliedTheme()

  useEffect(() => {
    document.documentElement.lang = translator.resolvedLanguage ?? 'zh-CN'
  }, [translator.resolvedLanguage])

  const cycleTheme = () => {
    const nextTheme = {
      system: 'light',
      light: 'dark',
      dark: 'system',
    } as const
    setTheme(nextTheme[theme])
  }

  return (
    <div className="app-shell">
      <aside className="desktop-sidebar">
        <Brand />
        <span className="sidebar-caption">{t('navigation.yourSpace')}</span>
        <nav aria-label={t('navigation.primary')}>
          <Navigation />
        </nav>
        <div className="sidebar-note">
          <span className="sidebar-note-icon">
            <Heart size={16} fill="currentColor" />
          </span>
          <p>{t('shell.sidebarNote')}</p>
        </div>

      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="mobile-brand">
            <Brand />
          </div>
          <p className="topbar-caption">{t('shell.topbar')}</p>
          <div className="topbar-actions">
            <button
              className="icon-button theme-cycle"
              onClick={cycleTheme}
              type="button"
              aria-label={t('settings.cycleTheme')}
              title={t('settings.cycleTheme')}
            >
              {theme === 'system' ? (
                <Sun size={18} />
              ) : theme === 'light' ? (
                <Moon size={18} />
              ) : (
                <Monitor size={18} />
              )}
            </button>
            <div className="language-picker">
              <button
                type="button"
                className="language-button"
                aria-expanded={languageMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setLanguageMenuOpen((open) => !open)}
              >
                {t('language.short')}
                <ChevronDown size={14} />
              </button>
              {languageMenuOpen && (
                <div
                  className="language-menu"
                  role="listbox"
                  aria-label={t('settings.language')}
                >
                  {(['zh-CN', 'en', 'zh-TW', 'ms'] as const).map((language) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={i18n.language === language}
                      key={language}
                      onClick={() => {
                        void i18n.changeLanguage(language)
                        setLanguageMenuOpen(false)
                      }}
                    >
                      {t(`language.${language}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">
          <UpdateNotice />
          <ExperienceLinks />
          <AgeAdmissionGate><Outlet /></AgeAdmissionGate>
        </main>

        <nav className="mobile-navigation" aria-label={t('navigation.primary')}>
          <Navigation />
        </nav>
      </div>
    </div>
  )
}

function Brand() {
  return (
    <NavLink className="brand" to="/" aria-label="LoveOS home">
      <span className="brand-mark">
        <Heart size={18} strokeWidth={2.2} />
      </span>
      <span className="brand-wordmark">
        love<span>os</span>
      </span>
    </NavLink>
  )
}

function Navigation() {
  const { t } = useTranslation()

  return (
    <ul className="navigation-list">
      {primaryTabs.map(({ path, labelKey, icon: Icon }) => (
        <li key={path}>
          <NavLink
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              `navigation-link${isActive ? ' is-active' : ''}`
            }
          >
            <Icon size={19} strokeWidth={1.8} />
            <span>{t(labelKey)}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  )
}
