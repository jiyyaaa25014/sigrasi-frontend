import { useEffect, useRef, useState } from 'react'
import useAuth from './context/useAuth.js'
import logo from './assets/images/sigrasi-login-logo.png'
import companyLogo from './assets/images/tirta-asasta-logo.png'
import Dashboard from './pages/DashboardPage.jsx'
import DataModal from './components/DataModal.jsx'
import DataTable from './components/DataTable.jsx'
import FileActionIcon from './components/FileActionIcon.jsx'
import MenuIcon from './components/MenuIcon.jsx'
import NotificationPage from './components/NotificationPage.jsx'
import CertificateGrid from './components/CertificateGrid.jsx'
import Badge from './components/StatusBadge.jsx'
import Stat from './components/StatCard.jsx'
import { menuGroups, pageTitles, readSavedData, storageKey, today } from './data/sigrasiData.js'
import api from './services/api.js'
import './App.css'

const archiveStandardDefinitions = [
  { key: '9001', code: 'ISO 9001', description: 'Sistem Manajemen Mutu' },
  { key: '14001', code: 'ISO 14001', description: 'Sistem Manajemen Lingkungan' },
  { key: '37001', code: 'ISO 37001', description: 'Sistem Manajemen Anti Penyuapan' },
  { key: '45001', code: 'ISO 45001', description: 'Sistem Manajemen K3' },
]

function LateBadge({ days }) {
  return Number(days) > 0 ? <span className="late-badge">Terlambat {days} hari</span> : null
}

function standardKey(value) {
  return String(value || '').match(/\d{4,5}/)?.[0] || ''
}

function notificationAge(value) {
  const timestamp = Date.parse(value || '')
  if (!Number.isFinite(timestamp)) return ''
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000))
  if (minutes < 1) return 'Baru saja'
  if (minutes < 60) return `${minutes} menit yang lalu`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} jam yang lalu`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} hari yang lalu`
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(timestamp)
}

function App() {
  const [data, setData] = useState(readSavedData)
  const [apiMessage, setApiMessage] = useState('')
  const { user, logout } = useAuth()
  const [page, setPage] = useState('dashboard')
  const [selectedItem, setSelectedItem] = useState(null)
  const [findingDetail, setFindingDetail] = useState(null)
  const [detailDocument, setDetailDocument] = useState(null)
  const [findingAttachmentPreview, setFindingAttachmentPreview] = useState(null)
  const [findingPage, setFindingPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [findingFilters, setFindingFilters] = useState({ standard: '', department: '', from: '', to: '' })
  const [verificationFilters, setVerificationFilters] = useState({ standard: '', department: '', from: '', to: '' })
  const [reportFilters, setReportFilters] = useState({ standard: '', department: '', status: '', from: '', to: '' })
  const [verificationModal, setVerificationModal] = useState(null)
  const [verificationErrors, setVerificationErrors] = useState({})
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [notificationTarget, setNotificationTarget] = useState(null)
  const notificationRef = useRef(null)
  const userNotifications = data.notifications
    .filter((item) => item.userId === user.id)
    .sort((left, right) => Date.parse(right.date || '') - Date.parse(left.date || ''))
  const recentNotifications = userNotifications.slice(0, 5)
  const unread = userNotifications.filter((item) => !item.read).length
  const visibleMenuGroups = menuGroups
    .map((group) => ({ ...group, items: group.items.filter(([key]) => user.role === 'spi' ? key !== 'followups' : !['verification', 'activities', 'users', 'standards', 'departments'].includes(key)) }))
    .filter((group) => group.items.length > 0)

  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(data)) }, [data])
  useEffect(() => {
    let active = true
    const refresh = () => api.get('/notifications').then((response) => {
      if (active) setData((current) => ({ ...current, notifications: response.data.data || [] }))
    }).catch(() => {})
    const timer = window.setInterval(refresh, 45000)
    window.addEventListener('focus', refresh)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [user.id])
  useEffect(() => {
    if (page !== 'verification' || !notificationTarget) return
    document.getElementById(`verification-row-${notificationTarget}`)?.scrollIntoView({ block: 'center' })
  }, [page, notificationTarget])
  useEffect(() => {
    if (!findingDetail?.documentationUrl) return undefined
    let active = true
    let objectUrl
    api.get(`/temuan/${findingDetail.id}/file`, { responseType: 'blob' })
      .then((response) => {
        if (!active) return
        objectUrl = URL.createObjectURL(response.data)
        setFindingAttachmentPreview({ url: objectUrl, type: response.data.type })
      })
      .catch((error) => {
        if (active) setApiMessage(error.response?.data?.message || 'Pratinjau lampiran temuan gagal dimuat.')
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [findingDetail?.id, findingDetail?.documentationUrl])
  useEffect(() => {
    if (!notificationOpen) return undefined
    const closeOnOutsideClick = (event) => {
      if (!notificationRef.current?.contains(event.target)) setNotificationOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setNotificationOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [notificationOpen])
  useEffect(() => {
    let active = true
    Promise.allSettled([
      api.get('/temuan', user.role === 'iso' && user.departmentId ? { params: { unit_kerja_id: user.departmentId } } : {}),
      api.get('/master/standar-iso'),
      api.get('/master/unit-kerja'),
      api.get('/sertifikat'),
      api.get('/arsip'),
      api.get('/verifikasi'),
      api.get('/notifications'),
      user.role === 'spi' ? api.get('/users') : Promise.resolve(null),
      user.role === 'spi' ? api.get('/master/standar-iso/manage') : Promise.resolve(null),
      user.role === 'spi' ? api.get('/master/unit-kerja/manage') : Promise.resolve(null),
      user.role === 'spi' ? api.get('/activities') : Promise.resolve(null),
    ]).then((results) => {
      if (!active) return
      const [findingsResult, standardsResult, departmentsResult, certificatesResult, archivesResult, followupsResult, notificationsResult, usersResult, managedStandardsResult, managedDepartmentsResult, activitiesResult] = results
      const serverData = {}
      if (findingsResult.status === 'fulfilled') serverData.findings = findingsResult.value.data.data || []
      if (standardsResult.status === 'fulfilled') serverData.standards = (standardsResult.value.data.data || []).map((item) => ({ id: item.id, code: item.kode_standar, name: item.nama_standar, active: true, clauses: (item.klausul || []).map((clause) => ({ id: clause.id, number: clause.nomor_klausul, name: clause.nama_klausul })) }))
      if (departmentsResult.status === 'fulfilled') serverData.departments = (departmentsResult.value.data.data || []).map((item) => ({ id: item.id, code: item.kode_unit, name: item.nama_unit, head: item.kepala_unit || '' }))
      if (certificatesResult.status === 'fulfilled') serverData.certificates = certificatesResult.value.data.data || []
      if (archivesResult.status === 'fulfilled') serverData.archives = archivesResult.value.data.data || []
      if (followupsResult.status === 'fulfilled') serverData.followups = followupsResult.value.data.data || []
      if (notificationsResult.status === 'fulfilled') serverData.notifications = notificationsResult.value.data.data || []
      if (usersResult?.status === 'fulfilled') serverData.users = usersResult.value.data.data || []
      if (managedStandardsResult?.status === 'fulfilled') serverData.standards = (managedStandardsResult.value.data.data || []).map((item) => ({ ...item, clauses: item.clauses || [] }))
      if (managedDepartmentsResult?.status === 'fulfilled') serverData.departments = managedDepartmentsResult.value.data.data || []
      if (activitiesResult?.status === 'fulfilled') serverData.activities = activitiesResult.value.data.data || []
      if (Object.keys(serverData).length) {
        setData((current) => ({ ...current, ...serverData }))
      }
      const backendResponded = results.some((result) => result.status === 'fulfilled' && result.value?.data?.success)
      setApiMessage(backendResponded ? '' : 'Backend belum dapat dijangkau. Periksa koneksi API; data lokal ditampilkan sementara.')
    })
    return () => { active = false }
  }, [user.id, user.role, user.departmentId])
  useEffect(() => {
    if (!['archives', 'archive-standard', 'archive-clause'].includes(page)) return
    let active = true
    Promise.all([api.get('/arsip'), api.get('/master/standar-iso')])
      .then(([archivesResponse, standardsResponse]) => {
        if (!active) return
        const standards = (standardsResponse.data.data || []).map((item) => ({
          id: item.id,
          code: item.kode_standar,
          name: item.nama_standar,
          active: true,
          clauses: (item.klausul || []).map((clause) => ({
            id: clause.id,
            number: clause.nomor_klausul,
            name: clause.nama_klausul,
          })),
        }))
        setData((current) => ({
          ...current,
          archives: archivesResponse.data.data || [],
          standards,
        }))
        setApiMessage('')
      })
      .catch((error) => {
        if (active) setApiMessage(error.response?.data?.message || 'Arsip dokumen gagal dimuat dari backend.')
      })
    return () => { active = false }
  }, [page, user.id])
  useEffect(() => {
    if (page !== 'certificates') return
    let active = true
    api.get('/sertifikat')
      .then((response) => {
        if (!active) return
        setData((current) => ({ ...current, certificates: response.data.data || [] }))
        setApiMessage('')
      })
      .catch((error) => {
        if (active) setApiMessage(error.response?.data?.message || 'Sertifikat gagal dimuat dari backend.')
      })
    return () => { active = false }
  }, [page, user.id])
  useEffect(() => {
    if (!['findings', 'finding-detail', 'followups', 'verification'].includes(page)) return

    let active = true
    let lastRefreshAt = 0
    const refreshFindings = async () => {
      const now = Date.now()
      if (now - lastRefreshAt < 500) return
      lastRefreshAt = now

      try {
        const requests = [
          api.get('/temuan', user.role === 'iso' && user.departmentId ? { params: { unit_kerja_id: user.departmentId } } : {}),
          api.get('/verifikasi'),
        ]
        const [findingsResponse, followupsResponse] = await Promise.all(requests)
        if (active) {
          const findings = findingsResponse.data.data || []
          setData((current) => ({ ...current, findings, followups: followupsResponse.data.data || [] }))
          setSelectedItem((current) => current ? findings.find((item) => item.id === current.id) || current : current)
        }
      } catch {
        if (active) setApiMessage('Daftar temuan dan tindak lanjut gagal dimuat. Periksa koneksi backend dan unit kerja akun ISO.')
      }
    }

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshFindings()
    }

    refreshFindings()
    const refreshTimer = window.setInterval(refreshFindings, 15000)
    window.addEventListener('focus', refreshFindings)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      window.clearInterval(refreshTimer)
      window.removeEventListener('focus', refreshFindings)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [page, user.id, user.role, user.departmentId])
  async function log(action, object, detail) {
    const entry = { id: Date.now(), date: new Date().toISOString(), user: user?.username || user?.name || 'Pengguna', action, object, detail }
    setData((current) => ({ ...current, activities: [entry, ...current.activities] }))
    if (user.role === 'spi') {
      try {
        await api.post('/activities', { action, object, detail })
      } catch {
        setApiMessage('Riwayat aktivitas gagal disimpan ke backend.')
      }
    }
  }
  async function save(type, item) {
    if (type === 'findings') {
      const standard = data.standards.find((row) => row.code === item.standard)
      const department = data.departments.find((row) => row.name === item.department)
      const payload = {
        judul_temuan: item.title,
        standar_iso_id: standard?.id,
        unit_kerja_id: department?.id,
        clause: item.clause || null,
        lokasi_spesifik: item.location || null,
        auditDate: item.auditDate || null,
        pic: item.pic || null,
        due_date: item.dueDate || null,
        deskripsi: item.description,
      }
      try {
        let savedResponse
        if (item.fileObject) {
          const form = new FormData()
          Object.entries(payload).forEach(([key, value]) => form.append(key, value ?? ''))
          form.append('dokumentasi', item.fileObject)
          if (modal?.item) {
            form.append('_method', 'PUT')
            savedResponse = await api.post(`/temuan/${modal.item.id}`, form)
          } else {
            savedResponse = await api.post('/temuan', form)
          }
        } else {
          savedResponse = modal?.item
            ? await api.put(`/temuan/${modal.item.id}`, payload)
            : await api.post('/temuan', payload)
        }
        const response = await api.get('/temuan')
        item = response.data.data.find((row) => row.id === savedResponse.data.data.id) || item
        setApiMessage('Perubahan temuan tersimpan di backend.')
      } catch (error) {
        setApiMessage(error.response?.data?.message || 'Temuan gagal disimpan ke backend. Periksa koneksi dan data wajib.')
        return false
      }
    }
    if (type === 'followups') {
      try {
        if (!item.fileObject) throw new Error('Pilih berkas tindak lanjut terlebih dahulu.')
        const finding = data.findings.find((row) => row.id === item.findingId)
        if (!finding) throw new Error('Temuan yang dipilih tidak ditemukan.')
        const form = new FormData()
        form.append('temuan_audit_id', String(finding.id))
        if (item.verifikasiId) form.append('verifikasi_id', String(item.verifikasiId))
        form.append('nama_dokumen', item.document)
        form.append('rekomendasi_perbaikan', item.recommendation)
        form.append('file', item.fileObject)
        const uploaded = await api.post('/verifikasi/upload', form)
        const response = await api.get('/verifikasi')
        const findingsResponse = await api.get('/temuan')
        setData((current) => ({ ...current, findings: findingsResponse.data.data || [], followups: response.data.data || [] }))
        item = response.data.data.find((row) => row.id === uploaded.data.data.id) || response.data.data[0]
        setApiMessage('Dokumen tindak lanjut berhasil diunggah ke backend.')
      } catch (error) {
        setApiMessage(error.response?.data?.message || error.message || 'Dokumen gagal diunggah ke backend.')
        return false
      }
    }
    if (type === 'archives' || type === 'certificates') {
      try {
        const form = new FormData()
        const fields = type === 'archives'
          ? ['standard', 'clause', 'title', 'number', 'pic', 'documentStatus', 'version']
          : ['standard', 'title', 'number', 'issuer', 'issueDate', 'expiryDate']
        fields.forEach((field) => form.append(field, item[field] ?? ''))
        if (type === 'archives') form.append('departments', JSON.stringify(item.departments || []))
        if (item.fileObject) form.append('file', item.fileObject)
        const endpoint = type === 'archives' ? '/arsip' : '/sertifikat'
        if (modal?.item) form.append('_method', 'PUT')
        const response = await api.post(modal?.item ? `${endpoint}/${modal.item.id}` : endpoint, form)
        const refreshed = await api.get(endpoint)
        item = refreshed.data.data.find((row) => row.id === response.data.data.id) || item
        setApiMessage(type === 'archives' ? 'Arsip tersimpan di backend.' : 'Sertifikat tersimpan di backend.')
      } catch (error) {
        setApiMessage(error.response?.data?.message || `${type === 'archives' ? 'Arsip' : 'Sertifikat'} gagal disimpan ke backend.`)
        return false
      }
    }
    if (type === 'users' || type === 'standards' || type === 'departments') {
      try {
        const endpoint = type === 'users' ? '/users' : type === 'standards' ? '/master/standar-iso' : '/master/unit-kerja'
        let payload
        if (type === 'users') {
          payload = { name: item.name, username: item.username, email: item.email, password: item.password || undefined, role: item.role, departmentId: data.departments.find((row) => row.name === item.department)?.id, active: item.active === false || item.active === 'false' ? false : true }
        } else if (type === 'standards') {
          payload = { code: item.code, name: item.name, active: item.active === false || item.active === 'false' ? false : true }
        } else {
          payload = { code: item.code, name: item.name, head: item.head }
        }
        const saved = modal?.item
          ? await api.put(`${endpoint}/${modal.item.id}`, payload)
          : await api.post(endpoint, payload)
        item = saved.data.data
        const refreshed = await api.get(type === 'standards' ? `${endpoint}/manage` : type === 'departments' ? `${endpoint}/manage` : endpoint)
        setData((current) => ({ ...current, [type]: refreshed.data.data || [] }))
        setApiMessage(`${pageTitles[type]} berhasil disimpan ke backend.`)
      } catch (error) {
        setApiMessage(error.response?.data?.message || `${pageTitles[type]} gagal disimpan ke backend.`)
        return false
      }
    }
    setData((current) => ({ ...current, [type]: item.id && current[type].some((row) => row.id === item.id) ? current[type].map((row) => row.id === item.id ? item : row) : [...current[type], item] }))
    log(modal?.item ? 'Memperbarui' : 'Menambahkan', pageTitles[type] || type, item.title || item.name || item.code || item.document || '')
    setModal(null)
    return true
  }
  async function updateRow(type, id, patch) {
    if (type === 'notifications') {
      try {
        await api.put(`/notifications/${id}`, { read: Boolean(patch.read) })
      } catch (error) {
        setApiMessage(error.response?.data?.message || 'Status notifikasi gagal disimpan ke backend.')
        return
      }
    }
    if (type === 'findings' && (patch.status || Object.hasOwn(patch, 'verificationDate'))) {
      try {
        await api.put(`/temuan/${id}`, patch)
        const response = await api.get('/temuan')
        setData((current) => ({ ...current, findings: response.data.data }))
      } catch (error) {
        setApiMessage(error.response?.data?.message || 'Status temuan gagal diperbarui di backend.')
        return
      }
    }
    if (type === 'followups' && ['Approved', 'Revisi / Ditolak'].includes(patch.status)) {
      try {
        await api.put(`/verifikasi/${id}/status`, {
          status_verifikasi: patch.status,
          catatan_spi: patch.note || '',
          ...(patch.status === 'Revisi / Ditolak' ? { due_date_revisi: patch.dueDateRevisi } : {}),
        })
        const response = await api.get('/verifikasi')
        setData((current) => ({ ...current, followups: response.data.data }))
        const findingsResponse = await api.get('/temuan')
        setData((current) => ({ ...current, findings: findingsResponse.data.data || [] }))
        setApiMessage('Status verifikasi tersimpan di backend.')
        return true
      } catch (error) {
        setApiMessage(error.response?.data?.message || 'Status verifikasi gagal diperbarui di backend.')
        return false
      }
    }
    setData((current) => ({ ...current, [type]: current[type].map((item) => item.id === id ? { ...item, ...patch } : item) }))
    return true
  }
  function go(next, filters = {}) {
    setPage(next)
    setFindingPage(1)
    setSearch(filters.search || '')
    setStatusFilter(filters.status || '')
    setVerificationFilters({ standard: '', department: '', from: '', to: '' })
    setFindingFilters((current) => ({ ...current, standard: filters.standard || '', department: filters.department || '' }))
    setSidebarOpen(false)
    setNotificationOpen(false)
  }
  function goToStatus(status) { go('findings', { status }) }
  async function openNotification(row) {
    setNotificationOpen(false)
    if (!row.read) {
      setData((current) => ({ ...current, notifications: current.notifications.map((item) => item.id === row.id ? { ...item, read: true } : item) }))
      api.put(`/notifications/${row.id}`, { read: true }).catch((error) => {
        setData((current) => ({ ...current, notifications: current.notifications.map((item) => item.id === row.id ? { ...item, read: false } : item) }))
        setApiMessage(error.response?.data?.message || 'Notifikasi gagal ditandai dibaca.')
      })
    }
    if (row.subjectType === 'finding') {
      const finding = data.findings.find((item) => String(item.id) === String(row.subjectId))
      go('findings')
      if (finding) openFindingDetail(finding)
      return
    }
    if (row.subjectType === 'document') {
      const document = data.followups.find((item) => String(item.id) === String(row.subjectId))
      if (user.role === 'spi') {
        setNotificationTarget(String(row.subjectId))
        go('verification')
      } else if (document) {
        openDetail('followup-preview', document)
      } else go('followups')
      return
    }
    const title = String(row.title || '').toLowerCase()
    go(title.includes('temuan') && !title.includes('dokumen') ? 'findings' : user.role === 'spi' ? 'verification' : 'followups')
  }
  async function readAllNotifications() {
    try {
      await api.post('/notifications/read-all')
      setData((current) => ({ ...current, notifications: current.notifications.map((row) => row.userId === user.id ? { ...row, read: true } : row) }))
    } catch (error) {
      setApiMessage(error.response?.data?.message || 'Notifikasi gagal diperbarui.')
    }
  }
  async function deleteNotification(id) {
    try {
      await api.delete(`/notifications/${id}`)
      setData((current) => ({ ...current, notifications: current.notifications.filter((row) => row.id !== id) }))
    } catch (error) {
      setApiMessage(error.response?.data?.message || 'Notifikasi gagal dihapus.')
    }
  }
  async function deleteCertificate(item) {
    if (!window.confirm(`Hapus sertifikat "${item.title}" beserta berkasnya?`)) return
    try {
      await api.delete(`/sertifikat/${item.id}`)
      setData((current) => ({ ...current, certificates: current.certificates.filter((row) => row.id !== item.id) }))
      setApiMessage('Sertifikat berhasil dihapus.')
    } catch (error) {
      setApiMessage(error.response?.data?.message || 'Sertifikat gagal dihapus.')
    }
  }
  function openDetail(next, item) { setSelectedItem(item); setPage(next); setSidebarOpen(false) }
  function openFindingDetail(item, document = null) { setFindingAttachmentPreview(null); setDetailDocument(document); setFindingDetail(item) }
  async function verifyFollowup(row, status, note = '', dueDateRevisi = '') {
    if (status === 'Revisi / Ditolak' && !note.trim()) {
      setVerificationErrors((current) => ({ ...current, [row.id]: 'Harap isi catatan alasan penolakan agar Tim ISO mengetahui bagian yang harus diperbaiki.' }))
      return
    }
    if (status === 'Revisi / Ditolak' && !dueDateRevisi) {
      setVerificationErrors((current) => ({ ...current, [row.id]: 'Tenggat waktu revisi wajib diisi.' }))
      return
    }
    setVerificationErrors((current) => ({ ...current, [row.id]: '' }))
    const saved = await updateRow('followups', row.id, { status, note, dueDateRevisi })
    if (saved) setVerificationModal(null)
  }

  function formatLocalDate(value) {
    if (!value) return ''
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`)
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date)
  }
  async function openFollowupFile(row, download = false) {
    const previewTab = download ? null : window.open('about:blank', '_blank')
    if (!download && !previewTab) {
      setApiMessage('Izinkan pop-up browser untuk membuka pratinjau dokumen.')
      return
    }
    try {
      const response = await api.get(`/verifikasi/${row.id}/file`, { params: download ? { download: 1 } : {}, responseType: 'blob' })
      const objectUrl = URL.createObjectURL(response.data)
      if (download) {
        const link = document.createElement('a')
        link.href = objectUrl
        link.download = row.fileName || row.document || 'dokumen-tindak-lanjut'
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
      } else if (previewTab) {
        previewTab.location.href = objectUrl
      }
    } catch (error) {
      previewTab?.close()
      setApiMessage(error.response?.data?.message || 'File tindak lanjut gagal dibuka atau diunduh.')
    }
  }

  async function openArchiveFile(row, download = false) {
    const previewTab = download ? null : window.open('about:blank', '_blank')
    if (!download && !previewTab) {
      setApiMessage('Izinkan pop-up browser untuk membuka pratinjau dokumen.')
      return
    }
    try {
      const response = await api.get(`/arsip/${row.id}/file`, { params: download ? { download: 1 } : {}, responseType: 'blob' })
      const objectUrl = URL.createObjectURL(response.data)
      if (download) {
        const link = document.createElement('a')
        link.href = objectUrl
        link.download = row.fileName || row.title || 'arsip-iso'
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
      } else if (previewTab) {
        previewTab.location.href = objectUrl
      }
    } catch (error) {
      previewTab?.close()
      setApiMessage(error.response?.data?.message || 'File arsip gagal dibuka atau diunduh.')
    }
  }

  async function deleteArchive(row) {
    if (!window.confirm(`Hapus dokumen “${row.title}” dari arsip?`)) return
    try {
      await api.delete(`/arsip/${row.id}`)
      setData((current) => ({ ...current, archives: current.archives.filter((item) => item.id !== row.id) }))
      setApiMessage('Dokumen arsip berhasil dihapus.')
    } catch (error) {
      setApiMessage(error.response?.data?.message || 'Dokumen arsip gagal dihapus.')
    }
  }

  if (!user) return null

  const filterRows = (rows, fields) => rows.filter((item) => (!search || fields.some((field) => String(item[field] ?? '').toLowerCase().includes(search.toLowerCase()))) && (!statusFilter || (statusFilter === 'Overdue' ? item.status !== 'Closed' && !['Menunggu Verifikasi', 'Approved', 'Diterima', 'Verified'].includes(item.followupStatus) && (item.dueDateRevision || item.dueDate) && (item.dueDateRevision || item.dueDate) < today : String(item.status ?? item.availability ?? '').toLowerCase() === statusFilter.toLowerCase())))

  let content
  if (page === 'dashboard') content = <Dashboard data={data} go={go} onStatusClick={goToStatus} user={user} />
  if (page === 'findings') {
    const rows = filterRows(data.findings, ['number', 'title', 'description', 'location', 'department', 'pic', 'standard']).filter((item) => (!findingFilters.standard || item.standard === findingFilters.standard) && (!findingFilters.department || item.department === findingFilters.department) && (!findingFilters.from || item.auditDate >= findingFilters.from) && (!findingFilters.to || item.auditDate <= findingFilters.to))
    const pageSize = 10
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
    const pageRows = rows.slice((findingPage - 1) * pageSize, findingPage * pageSize)
    const activeFilters = [
      search && ['search', 'Pencarian', search],
      findingFilters.standard && ['standard', 'Standar', findingFilters.standard],
      user.role === 'spi' && findingFilters.department && ['department', 'Unit', findingFilters.department],
      statusFilter && ['status', 'Status', statusFilter],
      findingFilters.from && ['from', 'Mulai', formatLocalDate(findingFilters.from)],
      findingFilters.to && ['to', 'Sampai', formatLocalDate(findingFilters.to)],
    ].filter(Boolean)
    const clearFilter = (key) => {
      if (key === 'search') setSearch('')
      else if (key === 'status') setStatusFilter('')
      else setFindingFilters((current) => ({ ...current, [key]: '' }))
      setFindingPage(1)
    }
    const updateFindingFilter = (event) => setFindingFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
    content = <>
      <div className="page-title-row"><div><h1 className="page-title">Temuan Audit</h1></div>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Tambah Temuan</button>}</div>
      <section className="panel findings-panel">
        <div className={`finding-filter-grid ${user.role === 'spi' ? 'has-unit-filter' : 'iso-unit-filter'}`}>
          <input className="finding-search search-control" value={search} onChange={(event) => { setSearch(event.target.value); setFindingPage(1) }} placeholder="Cari nomor, uraian, lokasi, auditor" aria-label="Cari temuan" />
          <select name="standard" value={findingFilters.standard} onChange={(event) => { updateFindingFilter(event); setFindingPage(1) }}><option value="">Semua standar</option>{data.standards.map((item) => <option key={item.id} value={item.code}>{item.code}</option>)}</select>
          {user.role === 'spi' && <select name="department" value={findingFilters.department} onChange={(event) => { updateFindingFilter(event); setFindingPage(1) }}><option value="">Semua unit</option>{data.departments.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select>}
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setFindingPage(1) }}><option value="">Semua status</option>{['Open', 'Closed', 'On Progress', 'Overdue'].map((value) => <option key={value}>{value}</option>)}</select>
          <label>Tanggal mulai<input name="from" type="date" value={findingFilters.from} onChange={(event) => { updateFindingFilter(event); setFindingPage(1) }} /></label>
          <label>Tanggal akhir<input name="to" type="date" value={findingFilters.to} onChange={(event) => { updateFindingFilter(event); setFindingPage(1) }} /></label>
          <button className="button-secondary filter-reset" onClick={() => { setSearch(''); setStatusFilter(''); setFindingFilters({ standard: '', department: '', from: '', to: '' }); setFindingPage(1) }}>Reset</button>
        </div>
        {activeFilters.length > 0 && <div className="finding-filter-chips" aria-label="Filter aktif">{activeFilters.map(([key, label, value]) => <button key={key} type="button" className="finding-filter-chip" onClick={() => clearFilter(key)}>{label}: <strong>{value}</strong><span aria-hidden="true">×</span></button>)}<button type="button" className="clear-filter-chips" onClick={() => { setSearch(''); setStatusFilter(''); setFindingFilters({ standard: '', department: '', from: '', to: '' }); setFindingPage(1) }}>Hapus semua</button></div>}
      <div className="table-wrap findings-table-wrap"><table className="data-table findings-data-table"><thead><tr><th>NO. TEMUAN</th><th>URAIAN TEMUAN</th><th>STANDAR / KLAUSUL</th><th>BAGIAN</th>{user.role === 'spi' ? <th>LOKASI TEMUAN</th> : <th>NAMA AUDITOR</th>}<th>DUE DATE</th><th>STATUS TEMUAN</th><th>AKSI</th></tr></thead><tbody>{pageRows.map((item) => <tr key={item.id}><td><strong>{item.number}</strong><small>{formatLocalDate(item.createdAt || item.auditDate)}</small><LateBadge days={item.lateDays} /></td><td><strong>{item.title}</strong><small>{user.role !== 'spi' && item.location ? `Lokasi: ${item.location} · ` : ''}{item.description}</small></td><td>{item.standard || '—'}<small>Klausul {item.clause || '—'}</small></td><td>{item.department || '—'}</td><td>{(user.role === 'spi' ? item.location : item.pic) || '—'}</td><td>{formatLocalDate(item.dueDateRevision || item.dueDate) || '—'}</td><td className="finding-status-cell"><Badge>{item.status}</Badge></td><td><div className="finding-row-actions"><button className="button-secondary" onClick={() => openFindingDetail(item)}>Detail</button>{user.role === 'spi' ? <button className="button-secondary" onClick={() => setModal({ type: page, item })}>Ubah</button> : (item.status === "Closed" || !(data.followups || []).some((followup) => String(followup.findingId) === String(item.id))) && <button className="button-primary" onClick={() => setModal({ type: 'followups', defaults: { findingId: item.id } })}>Tindak Lanjut</button>}</div></td></tr>)}</tbody></table>{!rows.length && <p className="empty-state">{user.role === 'iso' ? `Belum ada temuan untuk unit ${user.department || 'Anda'}. Tim SPI perlu membuat dan menetapkan temuan untuk unit ini.` : 'Belum ada temuan yang sesuai filter.'}</p>}</div>
        <footer className="findings-table-footer"><span>Format Formulir Resmi: <strong>07/FRM/SPI/IX/2024</strong></span><span>Menampilkan {rows.length ? (findingPage - 1) * pageSize + 1 : 0}–{Math.min(findingPage * pageSize, rows.length)} dari {rows.length} temuan</span><nav className="findings-pagination" aria-label="Pagination temuan"><button type="button" disabled={findingPage <= 1} onClick={() => setFindingPage((current) => Math.max(1, current - 1))}>Sebelumnya</button><span>Halaman <strong>{Math.min(findingPage, pageCount)}</strong> dari {pageCount}</span><button type="button" disabled={findingPage >= pageCount} onClick={() => setFindingPage((current) => Math.min(pageCount, current + 1))}>Berikutnya</button></nav></footer>
      </section>
    </>
  }
  if (page === 'finding-detail' && selectedItem) {
    const revisions = data.followups.filter((row) => row.findingId === selectedItem.id)
    content = <><div className="page-title-row"><div><h1 className="page-title">{selectedItem.title || selectedItem.number}</h1><p className="page-subtitle">{selectedItem.number} · {selectedItem.standard} · Klausul {selectedItem.clause || '—'} · {selectedItem.department}</p></div><div className="action-buttons"><Badge>{selectedItem.status}</Badge><button className="button-secondary" onClick={() => go('findings')}>Kembali</button>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: 'findings', item: selectedItem })}>Ubah temuan</button>}</div></div><section className="panel"><h2>Informasi temuan</h2><div className="detail-grid">{[['Deskripsi', selectedItem.description], ['Nama Auditor', selectedItem.pic], ['Tanggal audit', selectedItem.auditDate], ['Due date', selectedItem.dueDate], ['Standar ISO', selectedItem.standard], ['Klausul', selectedItem.clause]].map(([label, value]) => <div className="detail-item" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value || '—'}</div></div>)}</div></section><section className="panel"><h2>Foto Dokumentasi</h2>{selectedItem.documentationUrl ? <a href={selectedItem.documentationUrl} target="_blank" rel="noreferrer"><img src={selectedItem.documentationUrl} alt={`Dokumentasi temuan ${selectedItem.number}`} style={{ maxWidth: '100%', maxHeight: '480px', objectFit: 'contain', borderRadius: '8px' }} /></a> : <p className="muted">Belum ada foto dokumentasi untuk temuan ini.</p>}</section><section className="panel"><div className="section-heading"><h2>Dokumen tindak lanjut dan riwayat revisi</h2>{user.role === 'iso' && <button className="button-primary" onClick={() => setModal({ type: 'followups', item: { findingId: selectedItem.id, uploader: user.name } })}>＋ Unggah dokumen</button>}</div><DataTable rows={revisions} columns={['document', 'uploadedAt', 'uploader', 'status', 'note']} /></section>{user.role === 'spi' && <section className="panel"><h2>Status temuan</h2><p className="muted">Status ditentukan Tim SPI dan tampil sama pada halaman Tim ISO.</p><Badge>{selectedItem.status}</Badge></section>}</>
  }
  if (page === 'followups') {
    const rows = filterRows(data.followups, ['document', 'recommendation', 'uploader', 'department', 'note']).filter((row) => !statusFilter || row.status === statusFilter)
    const isIso = user.role === 'iso'
    content = <>
      <div className="page-title-row">
        <div><h1 className="page-title">Tindak Lanjut Hasil Temuan</h1></div>
        {isIso && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Unggah Dokumen</button>}
      </div>
      <section className="panel">
        <div className="toolbar">
          <input className="search-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari dokumen atau pengunggah" />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">Semua status</option><option>Menunggu Verifikasi</option><option>Approved</option><option>Revisi / Ditolak</option>
          </select>
        </div>
        <div className="table-wrap">
          <table className="data-table followups-table">
            <thead><tr>
              {isIso
                ? <><th>Temuan</th><th>Nama Dokumen</th><th>Uraian Tindak Lanjut</th></>
                : <><th>Dokumen</th><th>Bagian</th><th>Temuan</th><th>Pengunggah</th></>}
              <th>Tanggal</th><th>Status</th><th>Catatan SPI</th><th>Aksi</th>
            </tr></thead>
            <tbody>{rows.map((row) => {
              const finding = data.findings.find((item) => item.id === row.findingId)
              const findingCell = <td>{finding?.number || '—'}<small>{finding?.title}</small></td>
              return <tr key={row.id}>
                {isIso
                  ? <>{findingCell}<td>{row.document}</td><td>{row.recommendation || '—'}</td></>
                  : <><td>{row.document}{row.recommendation && <small>Uraian Tindak Lanjut: {row.recommendation}</small>}</td><td>{row.department || finding?.department || '—'}</td>{findingCell}<td>{row.uploader}</td></>}
                <td>{formatLocalDate(row.uploadedDateWib || row.uploadedAt)}<small><LateBadge days={row.lateDays} /></small></td>
                <td><Badge>{row.status}</Badge></td>
                <td>{row.note || '—'}{row.dueDateRevision && <small>Batas Revisi: {formatLocalDate(row.dueDateRevision)}</small>}</td>
                <td><div className="followup-row-actions">
                  {isIso && (String(row.status || '').toLowerCase().includes('revisi') || String(row.status || '').toLowerCase().includes('ditolak')) && <button className="button-secondary followup-revise-button" type="button" onClick={() => setModal({ type: 'followups', defaults: { findingId: row.findingId, verifikasiId: row.id, document: row.document, recommendation: row.recommendation || '' } })}>Revisi</button>}
                  <button className="button-secondary" onClick={() => openDetail('followup-preview', row)} aria-label="Lihat berkas" title="Lihat"><FileActionIcon action="view" /></button>
                </div></td>
              </tr>
            })}</tbody>
          </table>
          {!rows.length && <p className="empty-state">Belum ada dokumen tindak lanjut.</p>}
        </div>
      </section>
    </>
  }
  if (page === 'followup-preview' && selectedItem) {
    const finding = data.findings.find((item) => item.id === selectedItem.findingId)
    content = <><div className="page-title-row"><div><h1 className="page-title">Pratinjau Tindak Lanjut</h1><p className="page-subtitle">{finding?.number || 'Temuan'} · {finding?.title || ''}</p></div><button className="button-secondary" onClick={() => go('followups')}>← Kembali</button></div><section className="panel"><div className="detail-grid">{[['Bagian', selectedItem.department || finding?.department], ['Nama dokumen', selectedItem.document], ['Uraian Tindak Lanjut', selectedItem.recommendation], ['Nama file', selectedItem.fileName], ['Pengunggah', selectedItem.uploader], ['Tanggal unggah', selectedItem.uploadedAt], ['Status verifikasi', selectedItem.status], ['Catatan SPI', selectedItem.note || '—']].map(([label, value]) => <div className="detail-item" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value || '—'}</div></div>)}</div>{selectedItem.fileUrl ? <p className="form-actions"><button type="button" className="button-primary" onClick={() => openFollowupFile(selectedItem)}>Buka dokumen</button></p> : <p className="muted file-preview-note">Berkas dokumen ini belum tersedia.</p>}</section></>
  }
  if (page === 'verification') {
    const rows = data.followups.filter((row) => {
      const finding = data.findings.find((item) => String(item.id) === String(row.findingId))
      const query = search.trim().toLowerCase()
      const uploadDate = (row.uploadedDateWib || row.uploadedAt || '').slice(0, 10)
      return (!query || [finding?.number, finding?.title, finding?.location, row.document, row.recommendation, row.uploader].some((value) => String(value || '').toLowerCase().includes(query)))
        && (!verificationFilters.standard || finding?.standard === verificationFilters.standard)
        && (!verificationFilters.department || (finding?.department || row.department) === verificationFilters.department)
        && (!statusFilter || row.status === statusFilter)
        && (!(verificationFilters.from || verificationFilters.to) || Boolean(uploadDate))
        && (!verificationFilters.from || uploadDate >= verificationFilters.from)
        && (!verificationFilters.to || uploadDate <= verificationFilters.to)
    })
    const changeVerificationFilter = (event) => setVerificationFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
    content = <>
      <div className="heading"><div><h1>Verifikasi Dokumen</h1></div></div>
      <section className="panel">
        <div className="finding-filter-grid has-unit-filter">
          <input className="finding-search search-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nomor, temuan, dokumen" aria-label="Cari verifikasi" />
          <select name="standard" value={verificationFilters.standard} onChange={changeVerificationFilter} aria-label="Filter standar">
            <option value="">Semua standar</option>{data.standards.map((item) => <option key={item.id} value={item.code}>{item.code}</option>)}
          </select>
          <select name="department" value={verificationFilters.department} onChange={changeVerificationFilter} aria-label="Filter unit">
            <option value="">Semua unit</option>{data.departments.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">Semua status</option><option>Menunggu Verifikasi</option><option>Approved</option><option>Revisi / Ditolak</option>
          </select>
          <label>Tanggal mulai<input type="date" name="from" value={verificationFilters.from} onChange={changeVerificationFilter} /></label>
          <label>Tanggal akhir<input type="date" name="to" value={verificationFilters.to} onChange={changeVerificationFilter} /></label>
          <button className="button-secondary filter-reset" type="button" onClick={() => { setSearch(''); setStatusFilter(''); setVerificationFilters({ standard: '', department: '', from: '', to: '' }) }}>Reset</button>
        </div>
        <div className="table-wrap">
          <table className="data-table verification-table">
            <thead><tr><th>No Temuan</th><th>Temuan</th><th>Uraian Tindak Lanjut</th><th>Tanggal</th><th>Status &amp; Catatan</th><th>Aksi</th></tr></thead>
            <tbody>{rows.map((row) => {
              const finding = data.findings.find((item) => item.id === row.findingId)
              return <tr key={row.id} id={`verification-row-${row.id}`}>
                <td><strong>{finding?.number || '—'}</strong></td>
                <td>{finding?.title || '—'}<small>Bagian: {finding?.department || row.department || '—'}</small></td>
                <td className="verification-description">{row.recommendation || '—'}</td>
                <td>{formatLocalDate(row.uploadedDateWib || row.uploadedAt) || '—'}<small><LateBadge days={row.lateDays} /></small></td>
                <td><Badge>{row.status}</Badge>{row.note && <small>{row.note}</small>}{row.dueDateRevision && <small>Batas Revisi: {formatLocalDate(row.dueDateRevision)}</small>}</td>
                <td><div className="verification-row-actions">
                  {finding && <button className="button-secondary" type="button" onClick={() => openFindingDetail(finding, row)}>Detail</button>}
                  <button className="button-secondary" onClick={() => openFollowupFile(row)} aria-label="Lihat berkas" title="Lihat"><FileActionIcon action="view" /></button>
                  <button className="button-secondary" onClick={() => openFollowupFile(row, true)} aria-label="Unduh berkas" title="Unduh"><FileActionIcon action="download" /></button>
                  {row.status === 'Menunggu Verifikasi' && user.role === 'spi' && <>
                    <button className="button-primary" onClick={() => verifyFollowup(row, 'Approved')}>Setujui</button>
                    <button className="button-danger" onClick={() => { setVerificationErrors((current) => ({ ...current, [row.id]: '' })); setVerificationModal({ row, note: '', dueDateRevisi: today }) }}>Tolak / Revisi</button>
                  </>}
                </div></td>
              </tr>
            })}</tbody>
          </table>
          {!rows.length && <p className="empty-state">Belum ada dokumen untuk diverifikasi.</p>}
        </div>
      </section>
    </>
  }
  if (page === 'archives') {
    const standards = archiveStandardDefinitions.map((definition) => {
      const standard = data.standards.find((item) => item.active !== false && standardKey(item.code) === definition.key)
      const documents = data.archives.filter((item) => standardKey(item.standard) === definition.key)
      const usedClauses = new Set(documents.map((item) => item.clause).filter(Boolean))
      return { ...definition, standard, documents, clauseCount: Math.max(usedClauses.size, standard?.clauses?.length || 0) }
    })
    const query = search.trim().toLowerCase()
    const results = query ? data.archives.filter((item) => [item.title, item.number, item.version, item.standard, item.clause, item.clauseName, item.department, item.pic, item.note].some((value) => String(value || '').toLowerCase().includes(query))) : []
    const openResult = (row) => {
      const definition = archiveStandardDefinitions.find((item) => item.key === standardKey(row.standard))
      const standard = data.standards.find((item) => standardKey(item.code) === standardKey(row.standard))
      const standardFolder = { ...definition, standard, code: row.standard }
      openDetail('archive-clause', { standardFolder, standard: row.standard, clause: row.clause || '', clauseName: row.clauseName || 'Dokumen tanpa klausul' })
    }
    content = <><div className="page-title-row"><div><h1 className="page-title">Arsip Dokumen ISO</h1></div>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: 'archives' })}>＋ Tambah dokumen</button>}</div><section className="panel"><div className="toolbar"><input className="search-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama dokumen atau nomor klausul di semua standar" aria-label="Cari arsip di semua standar" />{search && <button className="button-secondary" onClick={() => setSearch('')}>Hapus pencarian</button>}</div>{query ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Standar</th><th>Klausul</th><th>No. Dokumen</th><th>Nama Dokumen</th><th>Unit Kerja / PIC</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{results.map((row) => <tr key={row.id}><td>{row.standardName || row.standard}</td><td>{row.clause ? `${row.clause} · ${row.clauseName || ''}` : 'Tanpa Klausul'}</td><td>{row.number || '—'}</td><td>{row.title}{row.version && <small>Versi / Rev: {row.version}</small>}</td><td>{row.department}<small>{row.pic || ''}</small></td><td><Badge>{row.status || row.availability}</Badge></td><td><div className="archive-actions"><button className="button-secondary" onClick={() => openArchiveFile(row)} aria-label="Lihat berkas" title="Lihat"><FileActionIcon action="view" /></button>{row.fileUrl && <button className="button-secondary" onClick={() => openArchiveFile(row, true)} aria-label="Unduh berkas" title="Unduh"><FileActionIcon action="download" /></button>}<button className="button-secondary" onClick={() => openResult(row)}>Buka klausul</button></div></td></tr>)}</tbody></table>{!results.length && <p className="empty-state">Tidak ada dokumen yang cocok dengan pencarian.</p>}</div> : <div className="archive-standard-grid">{standards.map((item) => <button className="archive-standard-card" key={item.key} onClick={() => openDetail('archive-standard', { ...item, code: item.standard?.code || `ISO${item.key}` })}><span className="archive-standard-icon">ISO</span><strong>{item.code}</strong><span>{item.description}</span><div className="archive-standard-counts"><span><b>{item.clauseCount}</b> klausul</span><span><b>{item.documents.length}</b> dokumen</span></div></button>)}</div>}</section></>
  }
  if (page === 'archive-standard' && selectedItem) {
    const standardFolder = selectedItem
    const standardCode = standardFolder.standard?.code || standardFolder.code
    const rows = data.archives.filter((item) => standardKey(item.standard) === standardFolder.key)
    const clauseMap = new Map((standardFolder.standard?.clauses || []).map((clause) => [String(clause.number), { clause: String(clause.number), clauseName: clause.name, documents: [] }]))
    rows.forEach((row) => {
      const key = String(row.clause || '')
      const group = clauseMap.get(key) || { clause: key, clauseName: row.clauseName || (key ? row.title : 'Dokumen tanpa klausul'), documents: [] }
      group.documents.push(row)
      if (!group.clauseName && row.clauseName) group.clauseName = row.clauseName
      clauseMap.set(key, group)
    })
    const clauses = [...clauseMap.values()].sort((a, b) => a.clause.localeCompare(b.clause, 'id', { numeric: true, sensitivity: 'base' }))
    content = <><div className="page-title-row"><div><div className="archive-breadcrumb"><button onClick={() => go('archives')}>Arsip Dokumen ISO</button><span>/</span><strong>{standardFolder.code}</strong></div><h1 className="page-title">{standardFolder.code}</h1><p className="page-subtitle">{standardFolder.description} · {clauses.length} folder klausul · {rows.length} dokumen</p></div><div className="action-buttons"><button className="button-secondary" onClick={() => go('archives')}>← Semua standar</button>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: 'archives', defaults: { standard: standardCode } })}>＋ Tambah dokumen</button>}</div></div><section className="panel"><div className="archive-clause-grid">{clauses.map((clause) => <button className="archive-clause-card" key={clause.clause || 'without-clause'} onClick={() => openDetail('archive-clause', { standardFolder, standard: standardCode, ...clause })}><span>Klausul</span><strong>{clause.clause || 'Tanpa Klausul'}</strong><span>{clause.clauseName}</span><small>{clause.documents.length} dokumen</small></button>)}</div>{!clauses.length && <p className="empty-state">Belum ada dokumen pada standar ini.</p>}</section></>
  }
  if (page === 'archive-clause' && selectedItem) {
    const clauseFolder = selectedItem
    const rows = data.archives.filter((item) => standardKey(item.standard) === standardKey(clauseFolder.standard) && (item.clause || '') === clauseFolder.clause).sort((a, b) => Number((a.documentStatus || a.status) !== 'Berlaku') - Number((b.documentStatus || b.status) !== 'Berlaku'))
    content = <><div className="page-title-row"><div><div className="archive-breadcrumb"><button onClick={() => go('archives')}>Arsip Dokumen ISO</button><span>/</span><button onClick={() => openDetail('archive-standard', clauseFolder.standardFolder)}>{clauseFolder.standardFolder?.code || clauseFolder.standard}</button><span>/</span><strong>Klausul {clauseFolder.clause || '—'}</strong></div><h1 className="page-title">{clauseFolder.clause ? `Klausul ${clauseFolder.clause}` : 'Dokumen tanpa klausul'}</h1><p className="page-subtitle">{clauseFolder.clauseName}</p></div><div className="action-buttons"><button className="button-secondary" onClick={() => openDetail('archive-standard', clauseFolder.standardFolder)}>← Kembali ke klausul</button>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: 'archives', defaults: { standard: clauseFolder.standard, clause: clauseFolder.clause } })}>＋ Tambah dokumen</button>}</div></div><section className="panel"><div className="section-heading"><h2>Dokumen dalam klausul ({rows.length})</h2></div><div className="table-wrap"><table className="data-table"><thead><tr><th>No. Dokumen</th><th>Nama Dokumen</th><th>Unit Kerja / PIC Terkait</th><th>Status Dokumen</th><th>Tanggal Unggah</th><th>Pengunggah</th><th>Aksi</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.number || '—'}</td><td><strong>{row.title}</strong>{row.version && <small>Versi / Rev: {row.version}</small>}<small>{row.fileName || 'File belum diunggah'}</small></td><td>{row.department || 'Umum'}<small>{row.pic || '—'}</small></td><td><Badge>{row.status || row.availability}</Badge></td><td>{formatLocalDate(row.uploadedAt)}</td><td>{row.uploader || '—'}</td><td><div className="archive-actions">{row.fileUrl ? <><button className="button-secondary" onClick={() => openArchiveFile(row)} aria-label="Lihat berkas" title="Lihat"><FileActionIcon action="view" /></button><button className="button-secondary" onClick={() => openArchiveFile(row, true)} aria-label="Unduh berkas" title="Unduh"><FileActionIcon action="download" /></button></> : <span className="muted">Belum ada file</span>}{user.role === 'spi' && <><button className="button-secondary" onClick={() => setModal({ type: 'archives', item: row })}>Ubah</button><button className="button-reject" onClick={() => deleteArchive(row)}>Hapus</button></>}</div></td></tr>)}</tbody></table>{!rows.length && <p className="empty-state">Belum ada dokumen dalam klausul ini.</p>}</div></section></>
  }
  if (page === 'certificates') {
    const rows = data.certificates.filter((item) => !search || ['standard', 'title', 'number', 'issuer', 'department'].some((field) => String(item[field] || '').toLowerCase().includes(search.toLowerCase()))).filter((item) => { const expired = item.expiryDate && item.expiryDate < today; const soon = item.expiryDate && !expired && (new Date(item.expiryDate) - new Date(today)) / 86400000 <= 90; return !statusFilter || (statusFilter === 'expired' ? expired : statusFilter === 'soon' ? soon : !expired && !soon) })
    content = <><div className="page-title-row"><div><h1 className="page-title">Sertifikat ISO</h1></div>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Tambah sertifikat</button>}</div><section className="panel"><div className="toolbar"><input className="search-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, nomor, penerbit, standar" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Semua masa berlaku</option><option value="active">Aktif</option><option value="soon">Akan kedaluwarsa</option><option value="expired">Kedaluwarsa</option></select><button className="button-secondary" onClick={() => { setSearch(''); setStatusFilter('') }}>Reset</button></div><CertificateGrid items={rows} today={today} canManage={user.role === 'spi'} onEdit={(item) => setModal({ type: 'certificates', item })} onDelete={deleteCertificate} onError={setApiMessage} /></section></>
  }
  if (page === 'certificate-detail' && selectedItem) {
    const expired = selectedItem.expiryDate && selectedItem.expiryDate < today
    const soon = selectedItem.expiryDate && !expired && (new Date(selectedItem.expiryDate) - new Date(today)) / 86400000 <= 90
    const canEdit = user.role === 'spi';
    content = <><div className="page-title-row"><div><h1 className="page-title">{selectedItem.title}</h1><p className="page-subtitle">{selectedItem.standard}</p></div><div className="action-buttons"><button className="button-secondary" onClick={() => go('certificates')}>Kembali</button>{canEdit && <button className="button-primary" onClick={() => setModal({ type: 'certificates', item: selectedItem })}>Ubah</button>}</div></div><section className="panel"><div className="detail-grid">{[['Bagian', selectedItem.department || 'Umum'], ['Nomor sertifikat', selectedItem.number], ['Lembaga penerbit', selectedItem.issuer], ['Tanggal terbit', selectedItem.issueDate], ['Tanggal kedaluwarsa', selectedItem.expiryDate], ['Masa berlaku', expired ? 'Kedaluwarsa' : soon ? 'Akan kedaluwarsa dalam 90 hari' : 'Aktif'], ['Berkas', selectedItem.fileName || 'Belum ada file'], ['Keterangan', selectedItem.description || '—']].map(([label, value]) => <div className="detail-item" key={label}><div className="detail-label">{label}</div><div className="detail-value">{label === 'Masa berlaku' ? <Badge>{value}</Badge> : value || '—'}</div></div>)}</div>{selectedItem.fileUrl && <div className="form-actions archive-actions"><a className="button-secondary" href={selectedItem.fileUrl} target="_blank" rel="noreferrer" aria-label="Lihat sertifikat" title="Lihat sertifikat"><FileActionIcon action="view" /></a><a className="button-secondary" href={selectedItem.fileUrl} download aria-label="Unduh sertifikat" title="Unduh sertifikat"><FileActionIcon action="download" /></a></div>}</section></>
  }
  if (page === 'reports') {
    const reportRows = data.findings.filter((item) => (!reportFilters.standard || item.standard === reportFilters.standard) && (!reportFilters.department || item.department === reportFilters.department) && (!reportFilters.status || item.status === reportFilters.status) && (!reportFilters.from || item.auditDate >= reportFilters.from) && (!reportFilters.to || item.auditDate <= reportFilters.to))
    const count = (status) => reportRows.filter((item) => item.status === status).length
    const updateReportFilter = (event) => setReportFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
    const exportCsv = () => {
      const columns = ['number', 'title', 'standard', 'description', 'department', 'pic', 'auditDate', 'dueDate', 'status']
      const csv = [columns.join(','), ...reportRows.map((row) => columns.map((key) => `"${String(row[key] || '').replaceAll('"', '""')}"`).join(','))].join('\r\n')
      const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a'); link.href = url; link.download = 'laporan-temuan-sigrasi.csv'; link.click(); URL.revokeObjectURL(url)
    }
    content = <><div className="heading"><div><h1>Laporan dan Rekap</h1></div><div className="action-buttons"><button className="button-primary" onClick={exportCsv}>Ekspor CSV</button><button className="button-secondary" onClick={() => window.print()}>Cetak / Simpan PDF</button></div></div><section className="panel report-filters"><label>Dari<input name="from" type="date" value={reportFilters.from} onChange={updateReportFilter} /></label><label>Sampai<input name="to" type="date" value={reportFilters.to} onChange={updateReportFilter} /></label><label>Standar<select name="standard" value={reportFilters.standard} onChange={updateReportFilter}><option value="">Semua standar</option>{data.standards.map((item) => <option key={item.id}>{item.code}</option>)}</select></label><label>Unit<select name="department" value={reportFilters.department} onChange={updateReportFilter}><option value="">Semua unit</option>{data.departments.map((item) => <option key={item.id}>{item.name}</option>)}</select></label><label>Status<select name="status" value={reportFilters.status} onChange={updateReportFilter}><option value="">Semua status</option>{['Open', 'Closed', 'On Progress'].map((item) => <option key={item}>{item}</option>)}</select></label><button className="button-secondary" onClick={() => setReportFilters({ standard: '', department: '', status: '', from: '', to: '' })}>Reset</button></section><section className="stats-grid"><Stat label="Total temuan" value={reportRows.length} /><Stat label="Open" value={count('Open')} /><Stat label="On Progress" value={count('On Progress')} /><Stat label="Closed" value={count('Closed')} /></section><section className="report-grid">{[['Temuan per standar', data.standards.map((row) => [row.code, reportRows.filter((item) => item.standard === row.code).length])], ['Temuan per unit kerja', data.departments.map((row) => [row.name, reportRows.filter((item) => item.department === row.name).length])]].map(([title, rows]) => <article className="panel" key={title}><h2>{title}</h2>{rows.map(([label, value]) => <div className="chart-row" key={label}><span className="chart-label">{label}</span><div className="chart-track"><div className="chart-fill" style={{ width: `${reportRows.length ? value / reportRows.length * 100 : 0}%` }} /></div><span className="chart-value">{value}</span></div>)}</article>)}</section><DataTable rows={reportRows} columns={['number', 'title', 'standard', 'department', 'auditDate', 'dueDate', 'status']} /></>
  }
  if (page === 'notifications') {
    content = <NotificationPage notifications={userNotifications} onOpen={openNotification} onReadAll={readAllNotifications} onDelete={deleteNotification} />
  }
  if (page === 'activities') content = <><div className="heading"><div><h1>Riwayat Aktivitas</h1></div></div><DataTable rows={data.activities} columns={['date', 'user', 'action', 'object', 'detail']} /></>
  if (['users', 'standards', 'departments'].includes(page)) {
    const rows = data[page]
    const columns = page === 'users' ? ['name', 'username', 'email', 'role', 'department', 'active'] : page === 'standards' ? ['code', 'name', 'active'] : ['code', 'name', 'head']
    content = <><div className="page-title-row"><div><h1 className="page-title">{pageTitles[page]}</h1></div>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Tambah</button>}</div><DataTable rows={rows} columns={columns} onEdit={user.role === 'spi' ? (item) => setModal({ type: page, item }) : null} /></>
  }

  return <>
    <div className={`mobile-overlay ${sidebarOpen ? 'is-open' : ''}`} onClick={() => setSidebarOpen(false)} />
    <div className="app-layout">
    <aside className={`app-sidebar ${['spi', 'iso'].includes(user.role) ? 'spi-sidebar' : ''} ${sidebarOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
      <div className="sidebar-inner">
      <div className="sidebar-navigation">
      <button className="brand-row brand-button" onClick={() => go('dashboard')}><span className="brand-mark"><img src={logo} alt="" /></span><span className="sidebar-brand-copy"><span className="brand-name-row"><span className="brand-name">SIGRASI</span><img className="company-brand-logo" src={companyLogo} alt="PT Tirta Asasta Depok" /></span><span className="brand-caption">Sistem Manajemen Terintegrasi</span></span></button>
      {visibleMenuGroups.map((group) => <div className="sidebar-menu-group" key={group.title}><div className="nav-section">{group.title}</div>{group.items.map(([key, label]) => <button key={key} className={`nav-link ${page === key ? 'is-active' : ''}`} onClick={() => go(key)} title={sidebarCollapsed ? label : undefined}><span className="nav-icon"><MenuIcon name={key} /></span><span className="nav-label">{label}</span>{key === 'notifications' && unread > 0 && <span className="nav-count">{unread}</span>}</button>)}</div>)}
      </div>
      <div className="sidebar-bottom">SIGRASI · {new Date().getFullYear()}<br />Manajemen dokumen dan audit ISO</div>
      </div>
    </aside>
    <div className={`app-shell ${['spi', 'iso'].includes(user.role) ? 'spi-shell' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <header className="app-header">
        <div className="header-left"><button className="menu-toggle" type="button" aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'} aria-expanded={!sidebarCollapsed} onClick={() => { if (window.matchMedia('(max-width: 760px)').matches) setSidebarOpen((open) => !open); else setSidebarCollapsed((collapsed) => !collapsed) }}><span className="sidebar-toggle-icon">☰</span></button><nav className="breadcrumb app-breadcrumb" aria-label="Breadcrumb"><button onClick={() => go('dashboard')}>Beranda</button><span>/</span><span className="breadcrumb-current">{pageTitles[page]}</span></nav></div>
        <div className="header-actions">
          <div className="notification-menu-wrap" ref={notificationRef}><button className="notification-button" type="button" onClick={() => setNotificationOpen((open) => !open)} aria-label={`Notifikasi${unread > 0 ? `, ${unread} belum dibaca` : ''}`} aria-haspopup="dialog" aria-expanded={notificationOpen}><MenuIcon name="notifications" />{unread > 0 && <span className="notification-count-badge">{unread > 99 ? '99+' : unread}</span>}</button>
            {notificationOpen && <section className="notification-dropdown" role="dialog" aria-label="Pemberitahuan terbaru"><div className="notification-dropdown-heading">Notifikasi{unread > 0 && <span>{unread} belum dibaca</span>}</div><div className="notification-dropdown-list">{recentNotifications.length ? recentNotifications.map((notification) => <button type="button" className={`notification-dropdown-item ${notification.read ? '' : 'unread'}`} key={notification.id} onClick={() => openNotification(notification)}><span className="notification-dropdown-title">{notification.title}</span><span className="notification-dropdown-detail">{notification.detail}</span><span className="notification-dropdown-age">{notificationAge(notification.date)}</span></button>) : <p className="notification-dropdown-empty">Belum ada pemberitahuan.</p>}</div><button type="button" className="notification-dropdown-footer" onClick={() => go('notifications')}>Lihat Semua Pemberitahuan</button></section>}</div>
          <div className="header-profile"><span className="profile-avatar" aria-hidden="true"><MenuIcon name="profile" /></span><div className="profile-text"><div className="profile-name">{user.role === 'iso' ? `Tim ISO - ${user.department || 'Unit'}` : user.name}</div><div className="profile-meta">{user.role === 'iso' ? user.name : 'Admin SPI'} · <span className="role-chip">TIM {user.role.toUpperCase()}</span></div></div></div>
          <button className="logout-button" onClick={logout}>Keluar</button>
        </div>
      </header>
      <main className={`page-content ${['spi', 'iso'].includes(user.role) ? 'spi-page-content' : ''} ${['spi', 'iso'].includes(user.role) && page === 'findings' ? 'spi-findings-page' : ''}`}>{apiMessage && <p className="api-status" role="status">{apiMessage}</p>}{content}</main>
    </div>
    </div>
    {modal && <DataModal type={modal.type} item={modal.item} defaults={modal.defaults} data={data} user={user} onClose={() => setModal(null)} onSave={save} onClauseAdded={(standard, clause) => setData((current) => ({ ...current, standards: current.standards.map((row) => row.code === standard ? { ...row, clauses: [...(row.clauses || []), clause] } : row) }))} />}
    {findingDetail && <div className="finding-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFindingDetail(null) }}><section className="finding-detail-modal" role="dialog" aria-modal="true" aria-labelledby="finding-detail-title"><header className="finding-detail-heading"><div><p>Detail Temuan Audit</p><h2 id="finding-detail-title">{findingDetail.number}</h2></div><button className="icon-button" type="button" onClick={() => setFindingDetail(null)} aria-label="Tutup detail">×</button></header><div className="finding-detail-content"><div className="finding-detail-status"><Badge>{findingDetail.status}</Badge><span>{findingDetail.standard || 'Standar belum ditentukan'} · Klausul {findingDetail.clause || '—'}</span></div><div className="finding-detail-grid">{[['Bagian', findingDetail.department], ['Nama auditor', findingDetail.pic], ['Tanggal dicatat', formatLocalDate(findingDetail.createdAt || findingDetail.auditDate)], ['Tanggal audit', formatLocalDate(findingDetail.auditDate)], ['Due date awal', formatLocalDate(findingDetail.dueDate)], ['Due date revisi', formatLocalDate(detailDocument?.dueDateRevision || findingDetail.dueDateRevision)], ['Lokasi spesifik', findingDetail.location], ['Uraian temuan', findingDetail.title], ...(detailDocument ? [['Uraian Tindak Lanjut', detailDocument.recommendation]] : []), ['Rekomendasi perbaikan dari SPI', findingDetail.description]].map(([label, value]) => <article className="finding-detail-field" key={label}><span>{label}</span><p>{value || '—'}</p></article>)}</div><section className="finding-attachment-section"><h3>Lampiran Dokumentasi</h3>{findingDetail.documentationUrl ? findingAttachmentPreview ? (findingAttachmentPreview.type.startsWith('image/') ? <img className="finding-inline-preview" src={findingAttachmentPreview.url} alt={`Lampiran dokumentasi ${findingDetail.number}`} /> : findingAttachmentPreview.type === 'application/pdf' ? <iframe className="finding-inline-pdf" src={findingAttachmentPreview.url} title={`Lampiran dokumentasi ${findingDetail.number}`} /> : <a className="button-secondary" href={findingAttachmentPreview.url} download={findingDetail.documentationFileName || 'lampiran-temuan'}>Unduh lampiran awal</a>) : <p className="muted">Memuat pratinjau lampiran…</p> : <p className="muted">Belum ada lampiran dokumentasi.</p>}</section>{detailDocument && <section className="finding-history-section"><h3>Dokumen yang diverifikasi</h3><article className="finding-history-item"><div><strong>{detailDocument.document}</strong><small>Diunggah {formatLocalDate(detailDocument.uploadedDateWib || detailDocument.uploadedAt)} · Tenggat pengiriman {formatLocalDate(detailDocument.uploadDueDate) || '—'}</small><LateBadge days={detailDocument.lateDays} /></div><div className="finding-history-actions"><Badge>{detailDocument.status}</Badge><button type="button" className="button-secondary" onClick={() => openFollowupFile(detailDocument)}>Lihat dokumen</button></div></article></section>}</div><footer className="finding-detail-footer"><button className="button-secondary" onClick={() => setFindingDetail(null)}>Tutup</button>{user.role === 'iso' && <button className="button-primary" onClick={() => { const findingId = findingDetail.id; setFindingDetail(null); setModal({ type: 'followups', defaults: { findingId } }) }}>＋ Tindak Lanjut</button>}</footer></section></div>}
    {verificationModal && <div className="local-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setVerificationModal(null) }}><section className="local-modal panel" role="dialog" aria-modal="true" aria-labelledby="revision-modal-title"><div className="section-heading"><h2 id="revision-modal-title">Tolak / Minta Revisi</h2><button className="icon-button" type="button" onClick={() => setVerificationModal(null)} aria-label="Tutup">×</button></div><p className="muted">{verificationModal.row.document}</p><form onSubmit={(event) => { event.preventDefault(); verifyFollowup(verificationModal.row, 'Revisi / Ditolak', verificationModal.note, verificationModal.dueDateRevisi) }}><div className="form-field wide"><label htmlFor="revision-note">Catatan SPI <span className="required-mark">*</span></label><textarea id="revision-note" required value={verificationModal.note} onChange={(event) => { setVerificationModal((current) => ({ ...current, note: event.target.value })); setVerificationErrors((current) => ({ ...current, [verificationModal.row.id]: '' })) }} placeholder="Jelaskan bukti atau bagian yang perlu diperbaiki" /></div><div className="form-field wide"><label htmlFor="revision-due-date">Tenggat Waktu Revisi (Due Date Baru) <span className="required-mark">*</span></label><input id="revision-due-date" type="date" min={today} required value={verificationModal.dueDateRevisi} onChange={(event) => { setVerificationModal((current) => ({ ...current, dueDateRevisi: event.target.value })); setVerificationErrors((current) => ({ ...current, [verificationModal.row.id]: '' })) }} /></div>{verificationErrors[verificationModal.row.id] && <p className="field-error" role="alert">{verificationErrors[verificationModal.row.id]}</p>}<div className="local-modal-actions"><button type="button" className="button-secondary" onClick={() => setVerificationModal(null)}>Batal</button><button className="button-reject" type="submit">Simpan & Tolak</button></div></form></section></div>}
  </>
}

export default App
