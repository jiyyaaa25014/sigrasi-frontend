import { useEffect, useState } from 'react'
import MenuIcon from './MenuIcon.jsx'

function dayStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function notificationGroup(value, now = new Date()) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'SEBELUMNYA'
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (dayStart(date) === dayStart(now)) return 'HARI INI'
  if (dayStart(date) === dayStart(yesterday)) return 'KEMARIN'
  return 'SEBELUMNYA'
}

function notificationTime(value, now = new Date()) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Waktu tidak tersedia'
  if (notificationGroup(value, now) === 'HARI INI') {
    const minutes = Math.max(0, Math.floor((now - date) / 60000))
    if (minutes < 1) return 'Baru saja'
    if (minutes < 60) return `${minutes} menit lalu`
    return `${Math.floor(minutes / 60)} jam lalu`
  }
  if (notificationGroup(value, now) === 'KEMARIN') return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date).replace('.', ':')
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function notificationKind(row) {
  const text = `${row.title || ''} ${row.detail || ''}`.toLowerCase()
  if (/ditolak|revisi|menunggu|overdue|terlambat/.test(text)) return 'attention'
  if (/disetujui|approved|selesai|diterima/.test(text)) return 'success'
  return 'new'
}

export default function NotificationPage({ notifications, onOpen, onReadAll, onDelete }) {
  const [now, setNow] = useState(() => new Date())
  const [deleting, setDeleting] = useState(null)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  async function deleteNotice(row) {
    if (!window.confirm('Hapus notifikasi ini?')) return
    setDeleting(row.id)
    try {
      await onDelete(row.id)
    } finally {
      setDeleting(null)
    }
  }
  return <>
    <div className="page-title-row notification-page-heading"><div><h1 className="page-title">Notifikasi</h1></div><button className="button-secondary" type="button" onClick={onReadAll} disabled={!notifications.some((row) => !row.read)}>Tandai semua dibaca</button></div>
    <div className="notification-groups">{['HARI INI', 'KEMARIN', 'SEBELUMNYA'].map((group) => {
      const rows = notifications.filter((row) => notificationGroup(row.date, now) === group)
      return rows.length > 0 && <section className="notification-group" key={group}><h2>{group}</h2><div className="notification-group-list">{rows.map((row) => {
        const kind = notificationKind(row)
        return <div className="notice-row" key={row.id}><button type="button" className={`notice-card ${row.read ? 'is-read' : 'is-unread'}`} aria-label={`${row.read ? 'Sudah dibaca' : 'Belum dibaca'}: ${row.title}. ${row.detail}`} onClick={() => onOpen(row)}>
          <span className={`notice-icon ${kind}`}><MenuIcon name={kind === 'success' ? 'verification' : kind === 'attention' ? 'activities' : row.subjectType === 'finding' ? 'findings' : 'archives'} /></span>
          <span className="notice-body"><strong>{row.detail?.startsWith('[TERLAMBAT]') && <span className="late-badge">Terlambat</span>} {row.title}</strong><span>{String(row.detail || '').replace(/^\[TERLAMBAT\]\s*/, '')}</span></span>
          <span className="notice-meta"><time dateTime={row.date}>{notificationTime(row.date, now)}</time></span>
        </button><button className="notice-delete" type="button" title="Hapus notifikasi" aria-label={`Hapus notifikasi: ${row.title}`} disabled={deleting !== null} onClick={() => deleteNotice(row)}><MenuIcon name="trash" /></button></div>
      })}</div></section>
    })}{!notifications.length && <p className="empty-state">Belum ada notifikasi.</p>}</div>
  </>
}
