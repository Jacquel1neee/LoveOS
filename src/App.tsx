import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AppLayout } from './layouts/AppLayout'
import { HomePage } from './pages/HomePage'
import { AuthProvider } from './features/auth/AuthProvider'
import { RequireAuth } from './features/auth/RequireAuth'
const ProfilePage = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })))
const LegalPage = lazy(() => import('./pages/LegalPage').then(m => ({ default: m.LegalPage })))
const AccountPage = lazy(() => import('./pages/AuthPage').then(m => ({ default: m.AccountPage })))
const AuthPage = lazy(() => import('./pages/AuthPage').then(m => ({ default: m.AuthPage })))

const MemoriesPanel = lazy(() => import('./features/memories/MemoriesPanel').then((module) => ({ default: module.MemoriesPanel })))
const DailyAiPanel = lazy(() => import('./features/ai/DailyAiPanel').then((module) => ({ default: module.DailyAiPanel })))
const IntimacyPanel = lazy(() => import('./features/memories/IntimacyPanel').then((module) => ({ default: module.IntimacyPanel })))

const DailyPanel = lazy(() => import('./features/play/DailyPanel').then((module) => ({ default: module.DailyPanel })))

const PlayPanel = lazy(() => import('./features/play/PlayPanel').then((module) => ({ default: module.PlayPanel })))

const ConnectPage = lazy(() =>
  import('./pages/ConnectPage').then((module) => ({ default: module.ConnectPage })),
)
const RepairCenterPage = lazy(() =>
  import('./pages/RepairCenterPage').then((module) => ({ default: module.RepairCenterPage })),
)
const CouplePage = lazy(() =>
  import('./pages/CouplePage').then((module) => ({ default: module.CouplePage })),
)
const CoupleSettingsPage = lazy(() =>
  import('./pages/CoupleSettingsPage').then((module) => ({ default: module.CoupleSettingsPage })),
)
const CoupleModesPage = lazy(() =>
  import('./pages/CoupleModesPage').then((module) => ({ default: module.CoupleModesPage })),
)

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
            <Route path="connect" element={<RouteContent><div className="page-stack love-connect-stack"><ConnectPage /><PlayPanel /><DailyPanel /><MemoriesPanel /><IntimacyPanel /><DailyAiPanel /></div></RouteContent>} />
            <Route path="repair" element={<RouteContent><RepairCenterPage /></RouteContent>} />
            <Route path="profile" element={<RouteContent><ProfilePage /></RouteContent>} />
            <Route path="legal" element={<RouteContent><LegalPage /></RouteContent>} />
            <Route path="legal/privacy" element={<RouteContent><LegalPage kind="privacy" /></RouteContent>} />
            <Route path="legal/terms" element={<RouteContent><LegalPage kind="terms" /></RouteContent>} />
            <Route path="legal/ai" element={<RouteContent><LegalPage kind="ai" /></RouteContent>} />
            <Route path="legal/retention" element={<RouteContent><LegalPage kind="retention" /></RouteContent>} />
            <Route path="couple/invite" element={<RouteContent><CouplePage /></RouteContent>} />
            <Route path="couple/settings" element={<RouteContent><CoupleSettingsPage /></RouteContent>} />
            <Route path="couple/modes" element={<RouteContent><CoupleModesPage /></RouteContent>} />
            <Route
              path="account/sign-in"
              element={<RouteContent><AuthPage kind="signIn" /></RouteContent>}
            />
            <Route
              path="account/sign-up"
              element={<RouteContent><AuthPage kind="signUp" /></RouteContent>}
            />
            <Route path="account/forgot" element={<RouteContent><AuthPage kind="forgot" /></RouteContent>} />
            <Route path="account/reset" element={<RouteContent><AuthPage kind="reset" /></RouteContent>} />
            <Route
              path="account/verified"
              element={<RouteContent><AuthPage kind="verified" /></RouteContent>}
            />
            <Route element={<RequireAuth />}>
              <Route path="account" element={<RouteContent><AccountPage /></RouteContent>} />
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
