import { useState } from 'react'
import logo from '../assets/images/sigrasi-login-logo.png'

export default function AuthPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function authenticate(credentials) {
    setBusy(true)
    setError('')
    try {
      await onLogin(credentials)
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        setError('Username atau password salah. Periksa kembali kredensial akun.')
      } else if (requestError.code === 'ERR_NETWORK' || !requestError.response) {
        setError('Server backend belum berjalan atau tidak dapat dijangkau di port 8001. Jalankan backend lalu coba lagi.')
      } else {
        setError(requestError.response?.data?.message || requestError.message || 'Login gagal. Silakan coba lagi.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    await authenticate({ username: username.trim(), password })
  }

  async function quickLogin(account) {
    setUsername(account.username)
    setPassword(account.password)
    await authenticate({ username: account.username, password: account.password })
  }

  return <main className="auth-page login-page">
    <section className="auth-card login-card">
    <img className="login-logo" src={logo} alt="Logo SIGRASI" />
    <h1 className="login-title">Masuk ke SIGRASI</h1>
    <p className="login-subtitle">Sistem Manajemen Terintegrasi PT Tirta Asasta Depok</p>
    <form className="auth-form login-reference-form" onSubmit={submit}>
      <label className="login-field-label" htmlFor="username">Username</label>
      <span className="login-input">
        <input id="username" name="username" type="text" placeholder="Username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
      </span>
      <label className="login-field-label" htmlFor="password">Kata Sandi</label>
      <span className="login-input password-input">
        <input id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Masukkan kata sandi" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <button className="password-visibility-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={showPassword}>
          {showPassword ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 9 5.2 9 7a9.8 9.8 0 01-2.2 3.3M6.2 6.2C3.9 7.7 3 10.5 3 12c0 1.8 3.8 7 9 7 1 0 2-.2 2.8-.6" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.2-7 9-7 9 7 9 7-3.2 7-9 7-9-7-9-7z" /><circle cx="12" cy="12" r="2.5" /></svg>}
        </button>
      </span>
      <button className="button-primary button-block login-signin" type="submit" disabled={busy}>{busy ? 'MEMERIKSA…' : <>Masuk Sekarang <span aria-hidden="true">→</span></>}</button>
      {import.meta.env.DEV && <div className="login-dev-access">
        <div className="login-dev-divider"><span>Akses Cepat Pengujian (Dev Mode)</span></div>
        <div className="login-dev-buttons">
          <button className="button-secondary login-dev-button" type="button" disabled={busy} onClick={() => quickLogin({ username: 'adminspi', password: 'SpiAdmin#2026' })}>Login SPI <small>(adminspi)</small></button>
          <button className="button-secondary login-dev-button" type="button" disabled={busy} onClick={() => quickLogin({ username: 'iso_ppmrti', password: 'IsoPpmrti@2026' })}>Login Tim ISO <small>(iso_ppmrti)</small></button>
        </div>
      </div>}
    </form>
    {error && <p className="auth-note" role="alert">{error}</p>}
    </section>
    <footer className="login-footer">© {new Date().getFullYear()} PT Tirta Asasta Depok · Keamanan Terenkripsi TLS 1.3</footer>
  </main>
}
