import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import App from '../App.jsx'
import AuthPage from '../pages/AuthPage.jsx'
import useAuth from '../context/useAuth.js'
import ProtectedRoute from './ProtectedRoute.jsx'
import api from '../services/api.js'

function LoginRoute() {
  const { user, login, ready } = useAuth()
  if (!ready) return <main className="auth-page"><p>Memeriksa sesi SIGRASI…</p></main>
  if (user) return <Navigate to={user.role === 'spi' ? '/spi' : '/iso'} replace />

  async function handleLogin(credentials) {
    const response = await api.post('/login', credentials)
    const payload = response.data
    if (!payload?.success || !payload.user || !payload.token) {
      throw new Error(payload?.message || 'Respons login dari server tidak lengkap.')
    }

    const profile = {
      ...payload.user,
      name: payload.user.name || payload.user.nama,
      role: String(payload.user.role || '').toLowerCase(),
      department: payload.user.departmentName || payload.user.department || '',
    }
    login(profile, payload.token)
  }

  return <AuthPage onLogin={handleLogin} />
}

function HomeRedirect() {
  const { user, ready } = useAuth()
  if (!ready) return <main className="auth-page"><p>Memeriksa sesi SIGRASI…</p></main>
  return <Navigate to={user ? (user.role === 'spi' ? '/spi' : '/iso') : '/login'} replace />
}

export default function AppRouter() {
  return <BrowserRouter><Routes>
    <Route path="/login" element={<LoginRoute />} />
    <Route path="/spi/*" element={<ProtectedRoute allowedRoles={['spi']}><App /></ProtectedRoute>} />
    <Route path="/iso/*" element={<ProtectedRoute allowedRoles={['iso']}><App /></ProtectedRoute>} />
    <Route path="/" element={<HomeRedirect />} />
    <Route path="*" element={<HomeRedirect />} />
  </Routes></BrowserRouter>
}
