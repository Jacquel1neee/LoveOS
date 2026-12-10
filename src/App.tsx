import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AppLayout } from './layouts/AppLayout'
import { ConnectPage } from './pages/ConnectPage'
import { HomePage } from './pages/HomePage'
import { ProfilePage } from './pages/ProfilePage'
import { RepairCenterPage } from './pages/RepairCenterPage'
import { AuthProvider } from './features/auth/AuthProvider'
import { RequireAuth } from './features/auth/RequireAuth'
import { AccountPage, AuthPage } from './pages/AuthPage'
import { CouplePage } from './pages/CouplePage'
import { CoupleSettingsPage } from './pages/CoupleSettingsPage'
import { CoupleModesPage } from './pages/CoupleModesPage'

const MissionsPage = lazy(() =>
  import('./pages/MissionsPage').then((module) => ({
    default: module.MissionsPage,
  })),
)
const MissionDetailPage = lazy(() =>
  import('./pages/MissionDetailPage').then((module) => ({
    default: module.MissionDetailPage,
  })),
)
const WalletPage = lazy(() =>
  import('./pages/WalletPage').then((module) => ({
    default: module.WalletPage,
  })),
)
const RewardsPage = lazy(() =>
  import('./pages/RewardsPage').then((module) => ({
    default: module.RewardsPage,
  })),
)
const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((module) => ({
    default: module.InventoryPage,
  })),
)
const GiftsPage = lazy(() =>
  import('./pages/GiftsPage').then((module) => ({
    default: module.GiftsPage,
  })),
)
const RulesPage = lazy(() =>
  import('./pages/RulesPage').then((module) => ({
    default: module.RulesPage,
  })),
)
const DeductionsPage = lazy(() =>
  import('./pages/DeductionsPage').then((module) => ({
    default: module.DeductionsPage,
  })),
)
const ChallengesPage = lazy(() =>
  import('./pages/ChallengesPage').then((module)=>({default:module.ChallengesPage})),
)

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route
              path="missions"
              element={<RouteContent><MissionsPage /></RouteContent>}
            />
            <Route
              path="missions/:missionId"
              element={<RouteContent><MissionDetailPage /></RouteContent>}
            />
            <Route
              path="wallet"
              element={<RouteContent><WalletPage /></RouteContent>}
            />
            <Route
              path="rewards"
              element={<RouteContent><RewardsPage /></RouteContent>}
            />
            <Route
              path="inventory"
              element={<RouteContent><InventoryPage /></RouteContent>}
            />
            <Route
              path="gifts"
              element={<RouteContent><GiftsPage /></RouteContent>}
            />
            <Route
              path="rules"
              element={<RouteContent><RulesPage /></RouteContent>}
            />
            <Route
              path="deductions"
              element={<RouteContent><DeductionsPage /></RouteContent>}
            />
            <Route
              path="challenges"
              element={<RouteContent><ChallengesPage /></RouteContent>}
            />
            <Route path="connect" element={<ConnectPage />} />
            <Route path="repair" element={<RepairCenterPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="couple/invite" element={<CouplePage />} />
            <Route path="couple/settings" element={<CoupleSettingsPage />} />
            <Route path="couple/modes" element={<CoupleModesPage />} />
            <Route
              path="account/sign-in"
              element={<AuthPage kind="signIn" />}
            />
            <Route
              path="account/sign-up"
              element={<AuthPage kind="signUp" />}
            />
            <Route path="account/forgot" element={<AuthPage kind="forgot" />} />
            <Route path="account/reset" element={<AuthPage kind="reset" />} />
            <Route
              path="account/verified"
              element={<AuthPage kind="verified" />}
            />
            <Route element={<RequireAuth />}>
              <Route path="account" element={<AccountPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App

function RouteContent({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <Suspense fallback={<p role="status">{t('auth.loading')}</p>}>
      {children}
    </Suspense>
  )
}
