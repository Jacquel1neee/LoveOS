import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { ConnectPage } from './pages/ConnectPage'
import { HomePage } from './pages/HomePage'
import { MissionsPage } from './pages/MissionsPage'
import { ProfilePage } from './pages/ProfilePage'
import { RepairPage } from './pages/RepairPage'
import { AuthProvider } from './features/auth/AuthProvider'
import { RequireAuth } from './features/auth/RequireAuth'
import { AccountPage, AuthPage } from './pages/AuthPage'
import { CouplePage } from './pages/CouplePage'
import { CoupleSettingsPage } from './pages/CoupleSettingsPage'
import { CoupleModesPage } from './pages/CoupleModesPage'
import { MissionDetailPage } from './pages/MissionDetailPage'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="missions" element={<MissionsPage />} />
            <Route path="missions/:missionId" element={<MissionDetailPage />} />
            <Route path="connect" element={<ConnectPage />} />
            <Route path="repair" element={<RepairPage />} />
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
