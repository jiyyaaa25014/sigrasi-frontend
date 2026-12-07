import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './assets/css/sigrasi.css'
import './assets/css/sigrasi-theme.css'
import './index.css'
import AuthProvider from './context/AuthProvider.jsx'
import AppRouter from './routes/AppRouter.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  </StrictMode>,
)
