import { useState } from 'react'
import logo from '../assets/images/sigrasi-login-logo.png'
import companyLogo from '../assets/images/tirta-asasta-logo.png'

function FieldIcon({ type }) {
  if (type === 'user') return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2" /><path d="M5.5 20c.5-3.4 2.7-5.1 6.5-5.1s6 1.7 6.5 5.1" /></svg>
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10" width="13" height="10" rx="2" /><path d="M8.5 10V7a3.5 3.5 0 017 0v3" /><circle cx="12" cy="15" r="1" /></svg>
}

function PasswordIcon({ visible }) {
  return visible
    ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.2-7 9-7 9 7 9 7-3.2 7-9 7-9-7-9-7z" /><circle cx="12" cy="12" r="2.5" /></svg>
    : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 9 5.2 9 7a9.8 9.8 0 01-2.2 3.3M6.2 6.2C3.9 7.7 3 10.5 3 12c0 1.8 3.8 7 9 7 1 0 2-.2 2.8-.6" /></svg>
}

export default function AuthPage({ onLogin }) {
  const [username, setUsername] = useState(() => window.localStorage.getItem('sigrasi-remembered-username') || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(Boolean(window.localStorage.getItem('sigrasi-remembered-username')))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function authenticate(credentials) {
    setBusy(true)
    setError('')
    if (remember) window.localStorage.setItem('sigrasi-remembered-username', credentials.username)
    else window.localStorage.removeItem('sigrasi-remembered-username')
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

  return <main className="auth-page login-page login-split-page">
    <section className="login-brand-panel" aria-label="Informasi SIGRASI">
      <div className="login-brand-top">
        <span className="login-brand-logo"><img src={logo} alt="Logo ISO SIGRASI" /></span>
        <span className="login-brand-copy"><span className="login-brand-title-line"><strong>SIGRASI</strong><img className="login-company-logo" src={companyLogo} alt="Logo PT Tirta Asasta Depok" /></span><small>PT Tirta Asasta Depok</small></span>
      </div>

      <div className="login-brand-message">
        <span className="login-brand-badge"><i />Internal Audit &amp; ISO 2026</span>
        <div>
          <h1>Sistem Manajemen<br />Terintegrasi</h1>
          <p>Platform terpusat untuk pengelolaan dokumen, pemantauan temuan audit internal, dan kepatuhan standar mutu perusahaan.</p>
        </div>
        <div className="login-standards">
          <span>Cakupan standar terintegrasi</span>
          <div>
            <b><i>✓</i> ISO 9001</b><b><i>✓</i> ISO 14001</b><b><i>⚖</i> ISO 37001</b><b><i>✓</i> ISO 45001</b>
          </div>
        </div>
      </div>

      <div className="login-brand-foot"><span>♙&nbsp; Akses Terenkripsi • Lingkungan Internal SPI</span><b>v2026.1</b></div>
    </section>

    <section className="login-form-panel" aria-label="Formulir masuk">
      <div className="login-form-area">
        <section className="login-card">
          <header className="login-form-heading">
            <h2>Masuk ke Akun Anda</h2>
            <p>Silakan masukkan kredensial Anda untuk mengakses sistem</p>
          </header>
          {error && <p className="auth-note login-alert" role="alert"><span aria-hidden="true">!</span>{error}</p>}
          <form className="login-reference-form" onSubmit={submit}>
            <label className="login-field-label" htmlFor="username">Email atau Username</label>
            <span className="login-input">
              <FieldIcon type="user" />
              <input id="username" name="username" type="text" placeholder="nama@tirtaasastadepok.co.id" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
            </span>
            <label className="login-field-label" htmlFor="password">Kata Sandi</label>
            <span className="login-input password-input">
              <FieldIcon type="lock" />
              <input id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Masukkan kata sandi" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button className="password-visibility-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={showPassword}><PasswordIcon visible={!showPassword} /></button>
            </span>
            <div className="login-form-options">
              <label><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> <span>Ingat saya</span></label>
              <button type="button" onClick={() => setError('Untuk mengatur ulang kata sandi, silakan hubungi administrator SPI.')}>Lupa kata sandi?</button>
            </div>
            <button className="login-signin" type="submit" disabled={busy}>{busy ? 'Memverifikasi…' : <>Masuk <span aria-hidden="true">→</span></>}</button>
            {import.meta.env.DEV && <div className="login-dev-access">
              <div className="login-dev-divider"><span>Akses Cepat Pengujian (Dev Mode)</span></div>
              <div className="login-dev-buttons">
                <button className="login-dev-button" type="button" disabled={busy} onClick={() => quickLogin({ username: 'adminspi', password: 'SpiAdmin#2026' })}>Login SPI <small>(adminspi)</small></button>
                <button className="login-dev-button" type="button" disabled={busy} onClick={() => quickLogin({ username: 'iso_ppmrti', password: 'IsoPpmrti@2026' })}>Login Tim ISO <small>(iso_ppmrti)</small></button>
              </div>
            </div>}
          </form>
        </section>
        <footer className="login-right-footer">SIGRASI • 2026 — PT Tirta Asasta Depok</footer>
      </div>
    </section>
  </main>
}
