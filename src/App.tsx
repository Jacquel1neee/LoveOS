import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { ConnectPage } from './pages/ConnectPage'
import { HomePage } from './pages/HomePage'
import { MissionsPage } from './pages/MissionsPage'
import { ProfilePage } from './pages/ProfilePage'
import { RepairPage } from './pages/RepairPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="missions" element={<MissionsPage />} />
          <Route path="connect" element={<ConnectPage />} />
          <Route path="repair" element={<RepairPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
