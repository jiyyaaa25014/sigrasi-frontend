import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthContext from './AuthContext.js'
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from './authStorage.js'
import api from '../services/api.js'

function getSavedUser() {
  try {
    const saved = localStorage.getItem(AUTH_USER_KEY)
    const user = saved ? JSON.parse(saved) : null
    const token = localStorage.getItem(AUTH_TOKEN_KEY)
    if (!token || !user?.name || !['spi', 'iso'].includes(String(user.role).toLowerCase())) return null
    return { ...user, role: String(user.role).toLowerCase() }
  } catch {
    return null
  }
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(getSavedUser)
  const [token, setToken] = useState(() => localStorage.getItem(AUTH_TOKEN_KEY))
  const [ready, setReady] = useState(() => !localStorage.getItem(AUTH_TOKEN_KEY))

  useEffect(() => {
    let active = true
    if (!token) {
      return () => { active = false }
    }

    api.get('/me')
      .then(({ data }) => {
        const profile = data.user
        if (!profile?.name || !['spi', 'iso'].includes(String(profile.role || '').toLowerCase())) {
          throw new Error('Sesi login tidak valid.')
        }
        const safeProfile = {
          ...profile,
          role: String(profile.role).toLowerCase(),
          department: profile.departmentName || profile.department || '',
        }
        if (active) {
          localStorage.setItem(AUTH_USER_KEY, JSON.stringify(safeProfile))
          setUser(safeProfile)
        }
      })
      .catch(() => {
        if (active) {
          localStorage.removeItem(AUTH_USER_KEY)
          localStorage.removeItem(AUTH_TOKEN_KEY)
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => { if (active) setReady(true) })

    return () => { active = false }
  }, [token])

  const login = useCallback((profile, token = null) => {
    const safeProfile = { ...profile, role: String(profile?.role || '').toLowerCase() }
    if (!safeProfile.name || !['spi', 'iso'].includes(safeProfile.role)) {
      throw new Error('Profil login harus memiliki nama dan role SPI atau ISO.')
    }

    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(safeProfile))
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token)
    else localStorage.removeItem(AUTH_TOKEN_KEY)
    setToken(token)
    setUser(safeProfile)
  }, [])

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(AUTH_TOKEN_KEY)) await api.post('/logout')
    } catch {
      // The local session is cleared even if the backend is unavailable.
    } finally {
      localStorage.removeItem(AUTH_USER_KEY)
      localStorage.removeItem(AUTH_TOKEN_KEY)
      setToken(null)
      setUser(null)
      setReady(true)
    }
  }, [])

  const value = useMemo(() => ({ user, token, ready, isAuthenticated: Boolean(user), login, logout }), [user, token, ready, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
