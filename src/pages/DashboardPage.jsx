import { useState, useEffect, useRef } from 'react'
import StatusBadge from '../components/StatusBadge.jsx'
import api from '../services/api.js'

function makeLocalDashboard(data = {}) {
  const findings = data.findings || []
  const standards = data.standards || []
  const departments = data.departments || []
  const certificates = data.certificates || []
  const countStatus = (status) => findings.filter((finding) => finding.status === status).length
  return {
    stats: { open: countStatus('Open'), on_progress: countStatus('On Progress'), closed: countStatus('Closed'), overdue: 0 },
    standards: standards.map((standard) => ({ ...standard, total: findings.filter((finding) => finding.standard === standard.code).length })),
    departmentsWithFindings: departments.map((department) => ({ ...department, total: findings.filter((finding) => finding.department === department.name).length })).filter((department) => department.total > 0),
    recentFindings: [...findings].sort((a, b) => String(b.auditDate).localeCompare(String(a.auditDate))).slice(0, 5).map((finding) => ({ id: finding.id, number: finding.number, status: finding.status, createdAt: finding.auditDate })),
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

  const { stats, standards, departmentsWithFindings, recentFindings, certificates } = dashboardData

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
          <p className="page-subtitle">
            Ringkasan progres temuan audit, notifikasi, area unit kerja, dan sertifikat ISO.
          </p>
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

        {/* Widget 2: Temuan Audit per Bagian */}
        <article className="panel dashboard-widget standards-widget">
          <div className="section-heading">
            <h2>Temuan Audit per Bagian</h2>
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
          <div className="notification-summary overdue">
            <span>◷</span>
            <strong>{stats.overdue} Overdue Findings</strong>
          </div>
          <div className="notification-summary new">
            <span>＋</span>
            <strong>{recentFindings.length} Temuan Terbaru</strong>
          </div>
          <div className="notification-list-heading">
            <strong>Temuan terbaru</strong>
            <button className="text-button" onClick={() => go('findings')}>
              Lihat semua ›
            </button>
          </div>
          {recentFindings.map((item) => (
            <div className="notification-finding" key={item.id}>
              <i />
              <span>
                <strong>{item.number}</strong>
                <small>
                  {item.createdAt
                    ? new Date(`${item.createdAt.slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '-'}
                </small>
              </span>
              <StatusBadge>{item.status}</StatusBadge>
            </div>
          ))}
        </article>
      </section>

      <section className="dashboard-bottom-grid">
        {/* Widget 4: Denah Perusahaan */}
        <article className="panel dashboard-map-widget">
          <div className="section-heading">
            <div>
              <h2>Denah Perusahaan &amp; Temuan di Area</h2>
              <p className="muted">Ringkasan temuan berdasarkan unit kerja</p>
            </div>
            <button className="text-button" onClick={() => go('findings')}>
              Buka rekap →
            </button>
          </div>
          <div className="area-overview">
            <div className="area-visual" aria-label="Diagram area unit kerja; bukan peta geografis">
              <div className="area-visual-title">
                AREA UNIT KERJA <span>{year}</span>
              </div>
              <div className="area-zones">
                {departmentsWithFindings.map((department, index) => (
                  <div className={`area-zone zone-${index % 6}`} key={department.id}>
                    <span className="area-marker">{index + 1}</span>
                    <strong>{department.name}</strong>
                    <small>{department.total} temuan</small>
                  </div>
                ))}
              </div>
              <div className="area-map-caption">Pilih unit untuk melihat temuan terkait</div>
            </div>
            <div className="area-legend">
              <div className="area-legend-title">TEMUAN PER UNIT</div>
              {departmentsWithFindings.map((department, index) => (
                <div key={department.id}>
                  <i className={`legend-dot zone-${index % 6}`} />
                  <span>{department.name}</span>
                  <strong>{department.total}</strong>
                </div>
              ))}
            </div>
          </div>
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
        </article>
      </section>
    </>
  )
}
