import { useState, useEffect, useRef } from 'react'
import CompanyAreaMap from '../components/CompanyAreaMap.jsx'
import api from '../services/api.js'

function makeLocalDashboard(data = {}) {
  const findings = data.findings || []
  const standards = data.standards || []
  const departments = data.departments || []
  const certificates = data.certificates || []
  const countStatus = (status) => findings.filter((finding) => finding.status === status).length
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
  const overdueFindings = findings.filter((finding) => {
    const deadline = finding.dueDateRevision || finding.dueDate
    const submitted = ['Menunggu Verifikasi', 'Approved', 'Diterima', 'Verified'].includes(finding.followupStatus)
    return finding.status !== 'Closed' && !submitted && deadline && deadline.slice(0, 10) < today
  }).map((finding) => ({ ...finding, dueDate: finding.dueDateRevision || finding.dueDate }))
  return {
    stats: { open: countStatus('Open'), on_progress: countStatus('On Progress'), closed: countStatus('Closed'), overdue: overdueFindings.length },
    overdueFindings: overdueFindings.slice(0, 3),
    standards: standards.map((standard) => ({ ...standard, total: findings.filter((finding) => finding.standard === standard.code).length })),
    departmentsWithFindings: departments.map((department) => ({ ...department, total: findings.filter((finding) => finding.department === department.name).length })).filter((department) => department.total > 0),
    recentFindings: [...findings].sort((a, b) => String(b.auditDate).localeCompare(String(a.auditDate))).slice(0, 3).map((finding) => ({ id: finding.id, number: finding.number, status: finding.status, createdAt: finding.auditDate })),
    certificates: certificates.slice(0, 5).map((certificate) => ({ ...certificate, title: certificate.title, standard: certificate.standard, expiryDate: certificate.expiryDate })),
  }
}

export default function DashboardPage({ go, user, data }) {
  const localDataRef = useRef(data)
  const [year, setYear] = useState(new Date().getFullYear())
  const [loadedYear, setLoadedYear] = useState(null)
  const [dashboardError, setDashboardError] = useState('')
  const [dashboardData, setDashboardData] = useState({
    stats: { open: 0, on_progress: 0, closed: 0, overdue: 0 },
    standards: [],
    departmentsWithFindings: [],
    recentFindings: [],
    certificates: []
  })

  useEffect(() => { localDataRef.current = data }, [data])

  useEffect(() => {
    let active = true
    api.get('/dashboard', { params: { year } })
      .then(({ data: response }) => {
        if (!response?.success || !response.data) throw new Error(response?.message || 'Format data dashboard tidak valid.')
        if (active) {
          setDashboardData(response.data)
          setDashboardError('')
          setLoadedYear(year)
        }
      })
      .catch((error) => {
        if (active) {
          setDashboardData(makeLocalDashboard(localDataRef.current))
          setDashboardError(error.response?.data?.message || 'Backend belum dapat dihubungi; menampilkan data lokal SIGRASI.')
          setLoadedYear(year)
        }
      })
    return () => { active = false }
  }, [year])

  const { stats, standards, departmentsWithFindings, overdueFindings = [], certificates } = dashboardData

  // Hitung persentase bar progress
  const total = Math.max(stats.open + stats.on_progress + stats.closed, 1)
  const openPercent = (stats.open / total) * 100
  const processPercent = (stats.on_progress / total) * 100
  const closedPercent = (stats.closed / total) * 100

  if (loadedYear !== year) {
    return <div className="p-6">Memuat data SIGRASI {year}...</div>
  }

  return (
    <>
      <div className="page-title-row dashboard-title-row">
        <div>
          <h1 className="page-title">
            Dashboard <span>· SIGRASI {year}</span>
          </h1>
        </div>
        <div className="dashboard-title-actions">
          {user?.role === 'iso' && (
            <button className="button-primary dashboard-upload" onClick={() => go('followups')}>
              ＋ Unggah dokumen
            </button>
          )}
          <label className="dashboard-year">
            Tahun
            <select
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
              aria-label="Pilih tahun dashboard"
            >
              {Array.from({ length: 5 }, (_, index) => new Date().getFullYear() - index).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {dashboardError && <p className="auth-note" role="status">{dashboardError}</p>}

      <section className="dashboard-top-grid">
        {/* Widget 1: Progress Temuan */}
        <article className="panel dashboard-widget progress-widget">
          <div className="section-heading">
            <h2>Progress Temuan</h2>
            <button className="text-button" onClick={() => go('findings')}>
              Semua temuan →
            </button>
          </div>
          <div className="progress-counts">
            <div className="progress-count open">
              <strong>{stats.open}</strong>
              <span>Open</span>
            </div>
            <div className="progress-count process">
              <strong>{stats.on_progress}</strong>
              <span>On Progress</span>
            </div>
            <div className="progress-count closed">
              <strong>{stats.closed}</strong>
              <span>Closed</span>
            </div>
          </div>
          <div className="progress-bars">
            <span className="open" style={{ width: `${openPercent}%` }} />
            <span className="process" style={{ width: `${processPercent}%` }} />
            <span className="closed" style={{ width: `${closedPercent}%` }} />
          </div>
          <div className="progress-legend">
            <span>
              <i className="open" />
              Open
            </span>
            <span>
              <i className="process" />
              On Progress
            </span>
            <span>
              <i className="closed" />
              Closed
            </span>
          </div>
          <button className="dashboard-small-link text-button" onClick={() => go('reports')}>
            Lihat tren dan laporan temuan
          </button>
        </article>

        {/* Widget 2: Temuan Audit per Standar ISO */}
        <article className="panel dashboard-widget standards-widget">
          <div className="section-heading">
            <h2>Temuan Audit per Standar ISO</h2>
            <button className="text-button" onClick={() => go('reports')}>
              Laporan →
            </button>
          </div>
          {standards.map((standard) => {
            const count = standard.total || 0
            const barWidth = count ? (count / total) * 100 : 4
            return (
              <div className="standard-progress-row" key={standard.id}>
                <span>{standard.name || standard.code}</span>
                <span className="standard-bar">
                  <i style={{ width: `${barWidth}%` }} />
                </span>
                <strong>{count}</strong>
              </div>
            )
          })}
        </article>

        {/* Widget 3: Notifikasi */}
        <article className="panel dashboard-widget notification-widget">
          <div className="section-heading">
            <h2>Notifikasi</h2>
            <button className="text-button" onClick={() => go('notifications')}>
              Lihat semua →
            </button>
          </div>
          <button type="button" className="notification-summary overdue" onClick={() => go('findings', { status: 'Overdue' })}>
            <span>◷</span>
            <strong>{stats.overdue} Temuan Lewat Due Date</strong>
          </button>
          <div className="notification-list-heading">
            <strong>Belum ditindaklanjuti</strong>
            <button className="text-button" onClick={() => go('findings', { status: 'Overdue' })}>
              Lihat semua ›
            </button>
          </div>
          {!overdueFindings.length && <p className="muted">Tidak ada temuan lewat due date yang menunggu tindak lanjut.</p>}
          {overdueFindings.map((item) => (
            <button type="button" className="notification-finding dashboard-overdue-item" key={item.id} onClick={() => go('findings', { search: item.number })}>
              <i />
              <span>
                <strong>{item.number}</strong>
                <small>{item.department || 'Unit kerja'}</small>
                <small>Due date: {item.dueDate
                    ? new Date(`${item.dueDate.slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '-'}
                </small>
              </span>
              <span className="late-badge">Telat</span>
            </button>
          ))}
        </article>
      </section>

      <section className="dashboard-bottom-grid">
        {/* Widget 4: Denah Perusahaan */}
        <article className="panel dashboard-map-widget">
          <div className="section-heading">
            <div>
              <h2>Denah Perusahaan &amp; Temuan di Area</h2>
            </div>
            <button className="text-button" onClick={() => go('findings')}>
              Buka rekap →
            </button>
          </div>
          <CompanyAreaMap findings={data.findings || []} year={year} />
        </article>

        {/* Widget 5: Sertifikat ISO */}
        <article className="panel dashboard-certificate-widget">
          <div className="section-heading">
            <h2>Sertifikat ISO</h2>
            <button className="text-button" onClick={() => go('certificates')}>
              Lihat semua →
            </button>
          </div>
          {certificates.map((item) => (
            <div className="certificate-row" key={item.id}>
              <span className="certificate-icon">▣</span>
              <span className="certificate-name">
                <strong>{item.standard}</strong>
                <small>{item.title}</small>
              </span>
              <time>{item.expiryDate || '—'}</time>
            </div>
          ))}
          <section className="company-map-units">
            <div className="section-heading"><h2>Ringkasan Temuan per Unit Kerja</h2></div>
            <div className="area-legend">
              {departmentsWithFindings.map((department, index) => (
                <button type="button" key={department.id} onClick={() => go('findings', { department: department.name })}>
                  <i className={`legend-dot zone-${index % 6}`} />
                  <span>{department.name}</span><strong>{department.total}</strong>
                </button>
              ))}
              {!departmentsWithFindings.length && <p className="muted">Belum ada temuan pada tahun ini.</p>}
            </div>
          </section>
        </article>
      </section>
    </>
  )
}
