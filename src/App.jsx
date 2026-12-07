import { useEffect, useState } from 'react'
import useAuth from './context/useAuth.js'
import logo from './assets/images/sigrasi-login-logo.png'
import Dashboard from './pages/DashboardPage.jsx'
import DataModal from './components/DataModal.jsx'
import DataTable from './components/DataTable.jsx'
import Badge from './components/StatusBadge.jsx'
import Stat from './components/StatCard.jsx'
import { menuGroups, pageTitles, readSavedData, storageKey, today } from './data/sigrasiData.js'
import api from './services/api.js'
import './App.css'

function App() {
  const [data, setData] = useState(readSavedData)
  const [apiMessage, setApiMessage] = useState('')
  const { user, logout } = useAuth()
  const [page, setPage] = useState('dashboard')
  const [selectedItem, setSelectedItem] = useState(null)
  const [modal, setModal] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [findingFilters, setFindingFilters] = useState({ standard: '', department: '', from: '', to: '' })
  const [reportFilters, setReportFilters] = useState({ standard: '', department: '', status: '', from: '', to: '' })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const unread = data.notifications.filter((item) => item.userId === user.id && !item.read).length
  const visibleMenuGroups = menuGroups
    .map((group) => ({ ...group, items: group.items.filter(([key]) => user.role === 'spi' ? key !== 'followups' : !['verification', 'activities', 'users', 'standards', 'departments'].includes(key)) }))
    .filter((group) => group.items.length > 0)

  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(data)) }, [data])
  useEffect(() => {
    let active = true
    Promise.allSettled([
      api.get('/temuan'),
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
      if (standardsResult.status === 'fulfilled') serverData.standards = (standardsResult.value.data.data || []).map((item) => ({ id: item.id, code: item.kode_standar, name: item.nama_standar }))
      if (departmentsResult.status === 'fulfilled') serverData.departments = (departmentsResult.value.data.data || []).map((item) => ({ id: item.id, code: item.kode_unit, name: item.nama_unit, head: item.kepala_unit || '' }))
      if (certificatesResult.status === 'fulfilled') serverData.certificates = certificatesResult.value.data.data || []
      if (archivesResult.status === 'fulfilled') serverData.archives = archivesResult.value.data.data || []
      if (followupsResult.status === 'fulfilled') serverData.followups = followupsResult.value.data.data || []
      if (notificationsResult.status === 'fulfilled') serverData.notifications = notificationsResult.value.data.data || []
      if (usersResult?.status === 'fulfilled') serverData.users = usersResult.value.data.data || []
      if (managedStandardsResult?.status === 'fulfilled') serverData.standards = managedStandardsResult.value.data.data || []
      if (managedDepartmentsResult?.status === 'fulfilled') serverData.departments = managedDepartmentsResult.value.data.data || []
      if (activitiesResult?.status === 'fulfilled') serverData.activities = activitiesResult.value.data.data || []
      if (Object.keys(serverData).length) {
        setData((current) => ({ ...current, ...serverData }))
      }
      setApiMessage(results.every((result) => result.status === 'fulfilled' || result.value === null) ? '' : 'Sebagian layanan backend belum tersedia; data lokal tetap ditampilkan untuk bagian tersebut.')
    })
    return () => { active = false }
  }, [user.role])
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
        auditDate: item.auditDate || null,
        pic: item.pic || null,
        due_date: item.dueDate || null,
        deskripsi: item.description,
      }
      try {
        const savedResponse = modal?.item
          ? await api.put(`/temuan/${modal.item.id}`, payload)
          : await api.post('/temuan', payload)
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
        form.append('nama_dokumen', item.document)
        form.append('file', item.fileObject)
        const uploaded = await api.post('/verifikasi/upload', form)
        const response = await api.get('/verifikasi')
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
          ? ['standard', 'clause', 'title', 'department', 'pic', 'availability', 'note']
          : ['standard', 'title', 'number', 'issuer', 'issueDate', 'expiryDate']
        fields.forEach((field) => form.append(field, item[field] ?? ''))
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
    if (type === 'followups' && ['Diterima', 'Ditolak'].includes(patch.status)) {
      try {
        await api.put(`/verifikasi/${id}/status`, {
          status_verifikasi: patch.status,
          catatan_spi: patch.note || '',
        })
        const response = await api.get('/verifikasi')
        setData((current) => ({ ...current, followups: response.data.data }))
        setApiMessage('Status verifikasi tersimpan di backend.')
        return
      } catch (error) {
        setApiMessage(error.response?.data?.message || 'Status verifikasi gagal diperbarui di backend.')
        return
      }
    }
    setData((current) => ({ ...current, [type]: current[type].map((item) => item.id === id ? { ...item, ...patch } : item) }))
  }
  function go(next) { setPage(next); setSearch(''); setStatusFilter(''); setSidebarOpen(false) }
  function openDetail(next, item) { setSelectedItem(item); setPage(next); setSidebarOpen(false) }

  if (!user) return null

  const filterRows = (rows, fields) => rows.filter((item) => (!search || fields.some((field) => String(item[field] ?? '').toLowerCase().includes(search.toLowerCase()))) && (!statusFilter || String(item.status ?? item.availability ?? '').toLowerCase() === statusFilter.toLowerCase()))

  let content
  if (page === 'dashboard') content = <Dashboard data={data} go={go} user={user} />
  if (page === 'findings') {
    const rows = filterRows(data.findings, ['number', 'title', 'description', 'department', 'pic', 'standard']).filter((item) => (!findingFilters.standard || item.standard === findingFilters.standard) && (!findingFilters.department || item.department === findingFilters.department) && (!findingFilters.from || item.auditDate >= findingFilters.from) && (!findingFilters.to || item.auditDate <= findingFilters.to))
    const updateFindingFilter = (event) => setFindingFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
    content = <><div className="page-title-row"><div><h1 className="page-title">Temuan Audit</h1><p className="page-subtitle">Temuan audit, unit penanggung jawab, dan status tindak lanjut.</p></div>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Tambah Temuan</button>}</div><section className="panel"><div className="toolbar"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nomor, uraian, PIC" aria-label="Cari temuan" /><select name="standard" value={findingFilters.standard} onChange={updateFindingFilter}><option value="">Semua standar</option>{data.standards.map((item) => <option key={item.id}>{item.code}</option>)}</select><select name="department" value={findingFilters.department} onChange={updateFindingFilter}><option value="">Semua unit</option>{data.departments.map((item) => <option key={item.id}>{item.name}</option>)}</select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Semua status</option>{['Open', 'On Progress', 'Closed'].map((value) => <option key={value}>{value}</option>)}</select><label className="compact-filter">Tanggal mulai<input name="from" type="date" value={findingFilters.from} onChange={updateFindingFilter} /></label><label className="compact-filter">Tanggal akhir<input name="to" type="date" value={findingFilters.to} onChange={updateFindingFilter} /></label><button className="button-secondary" onClick={() => { setSearch(''); setStatusFilter(''); setFindingFilters({ standard: '', department: '', from: '', to: '' }) }}>Reset</button><span className="muted">{rows.length} temuan</span></div><div className="table-wrap"><table className="data-table"><thead><tr><th>No. Temuan</th><th>Temuan / Deskripsi</th><th>Standar / Klausul</th><th>Bagian</th><th>PIC</th><th>Due Date</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.number}</strong><small>{item.auditDate}</small></td><td><strong>{item.title}</strong><small>{item.description}</small></td><td>{item.standard}<small>Klausul {item.clause}</small></td><td>{item.department}</td><td>{item.pic}</td><td>{item.dueDate || '—'}</td><td>{user.role === 'spi' ? <select aria-label={`Status ${item.number}`} value={item.status} onChange={(event) => updateRow('findings', item.id, { status: event.target.value })}>{['Open', 'On Progress', 'Closed'].map((s) => <option key={s}>{s}</option>)}</select> : <Badge>{item.status}</Badge>}</td><td><div className="action-buttons"><button className="button-secondary" onClick={() => openDetail('finding-detail', item)}>Detail</button>{user.role === 'spi' && <button className="button-secondary" onClick={() => setModal({ type: page, item })}>Ubah</button>}</div></td></tr>)}</tbody></table>{!rows.length && <p className="empty-state">{user.role === 'iso' ? `Belum ada temuan untuk unit ${user.department || 'Anda'}. Tim SPI perlu membuat dan menetapkan temuan untuk unit ini.` : 'Belum ada temuan yang sesuai filter.'}</p>}</div></section></>
  }
  if (page === 'finding-detail' && selectedItem) {
    const revisions = data.followups.filter((row) => row.findingId === selectedItem.id)
    content = <><div className="page-title-row"><div><h1 className="page-title">{selectedItem.title || selectedItem.number}</h1><p className="page-subtitle">{selectedItem.number} · {selectedItem.standard} · Klausul {selectedItem.clause || '—'} · {selectedItem.department}</p></div><div className="action-buttons"><Badge>{selectedItem.status}</Badge><button className="button-secondary" onClick={() => go('findings')}>Kembali</button>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: 'findings', item: selectedItem })}>Ubah temuan</button>}</div></div><section className="panel"><h2>Informasi temuan</h2><div className="detail-grid">{[['Deskripsi', selectedItem.description], ['PIC', selectedItem.pic], ['Tanggal audit', selectedItem.auditDate], ['Due date', selectedItem.dueDate], ['Standar ISO', selectedItem.standard], ['Klausul', selectedItem.clause]].map(([label, value]) => <div className="detail-item" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value || '—'}</div></div>)}</div></section><section className="panel"><div className="section-heading"><h2>Dokumen tindak lanjut dan riwayat revisi</h2>{user.role === 'iso' && <button className="button-primary" onClick={() => setModal({ type: 'followups', item: { findingId: selectedItem.id, uploader: user.name } })}>＋ Unggah dokumen</button>}</div><DataTable rows={revisions} columns={['document', 'uploadedAt', 'uploader', 'status', 'note']} /></section>{user.role === 'spi' && <section className="panel"><h2>Keputusan status temuan</h2><p className="muted">Tutup temuan setelah dokumen tindak lanjut terbaru diterima.</p><div className="toolbar"><select aria-label="Status temuan" value={selectedItem.status} onChange={(event) => { updateRow('findings', selectedItem.id, { status: event.target.value }); setSelectedItem({ ...selectedItem, status: event.target.value }); log('Mengubah status temuan', selectedItem.number, event.target.value) }}>{['Open', 'On Progress', 'Closed'].map((s) => <option key={s}>{s}</option>)}</select><label>Tanggal verifikasi <input type="date" defaultValue={selectedItem.verificationDate || ''} onChange={(event) => { updateRow('findings', selectedItem.id, { verificationDate: event.target.value }); setSelectedItem({ ...selectedItem, verificationDate: event.target.value }) }} /></label></div></section>}</>
  }
  if (page === 'followups') {
    const rows = filterRows(data.followups, ['document', 'uploader', 'department', 'note']).filter((row) => !statusFilter || row.status === statusFilter)
    content = <><div className="page-title-row"><div><h1 className="page-title">Tindak Lanjut Hasil Temuan</h1><p className="page-subtitle">Semua revisi, status verifikasi, dan identitas pengunggah.</p></div>{user.role === 'iso' && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Unggah Dokumen</button>}</div><section className="panel"><div className="toolbar"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari dokumen atau pengunggah" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Semua status</option><option>Menunggu Verifikasi</option><option>Diterima</option><option>Ditolak</option></select></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Dokumen</th><th>Bagian</th><th>Temuan</th><th>Pengunggah</th><th>Tanggal</th><th>Status</th><th>Catatan SPI</th><th></th></tr></thead><tbody>{rows.map((row) => { const finding = data.findings.find((item) => item.id === row.findingId); return <tr key={row.id}><td>{row.document}<small>{row.fileName || ''}</small></td><td>{row.department || finding?.department || '—'}</td><td>{finding?.number || '—'}<small>{finding?.title}</small></td><td>{row.uploader}</td><td>{row.uploadedAt}</td><td><Badge>{row.status}</Badge></td><td>{row.note || '—'}</td><td><button className="button-secondary" onClick={() => openDetail('followup-preview', row)}>Lihat</button></td></tr> })}</tbody></table>{!rows.length && <p className="empty-state">Belum ada dokumen tindak lanjut.</p>}</div></section></>
  }
  if (page === 'followup-preview' && selectedItem) {
    const finding = data.findings.find((item) => item.id === selectedItem.findingId)
    content = <><div className="page-title-row"><div><h1 className="page-title">Pratinjau Tindak Lanjut</h1><p className="page-subtitle">{finding?.number || 'Temuan'} · {finding?.title || ''}</p></div><button className="button-secondary" onClick={() => go('followups')}>← Kembali</button></div><section className="panel"><div className="detail-grid">{[['Bagian', selectedItem.department || finding?.department], ['Nama dokumen', selectedItem.document], ['Nama file', selectedItem.fileName], ['Pengunggah', selectedItem.uploader], ['Tanggal unggah', selectedItem.uploadedAt], ['Status verifikasi', selectedItem.status], ['Catatan SPI', selectedItem.note || '—']].map(([label, value]) => <div className="detail-item" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value || '—'}</div></div>)}</div>{selectedItem.fileUrl ? <p className="form-actions"><a className="button-primary" href={selectedItem.fileUrl} target="_blank" rel="noreferrer">Buka dokumen</a></p> : <p className="muted file-preview-note">Berkas dokumen ini belum tersedia.</p>}</section></>
  }
  if (page === 'verification') {
    const rows = data.followups.filter((row) => !statusFilter || row.status === statusFilter)
    content = <><div className="heading"><div><h1>Verifikasi Dokumen</h1><p>Periksa dokumen terbaru dan berikan keputusan.</p></div></div><section className="panel"><div className="toolbar"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Semua status</option><option>Menunggu Verifikasi</option><option>Diterima</option><option>Ditolak</option></select></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Temuan</th><th>Dokumen / pengunggah</th><th>Tanggal</th><th>Status dan catatan</th><th>Tindakan SPI</th></tr></thead><tbody>{rows.map((row) => { const finding = data.findings.find((item) => item.id === row.findingId); return <tr key={row.id}><td><strong>{finding?.number}</strong><small>{finding?.title}</small></td><td>{row.document}<small>{row.uploader}</small></td><td>{row.uploadedAt}</td><td><Badge>{row.status}</Badge><small>{row.note || ''}</small></td><td>{row.status === 'Menunggu Verifikasi' && user.role === 'spi' ? <div className="action-buttons"><button className="button-secondary" onClick={() => { updateRow('followups', row.id, { status: 'Ditolak', note: 'Mohon lengkapi bukti tindak lanjut.' }); log('Menolak revisi', 'Dokumen tindak lanjut', row.document) }}>Minta Revisi</button><button className="button-primary" onClick={() => { updateRow('followups', row.id, { status: 'Diterima', note: 'Dokumen diterima.' }); log('Menerima dokumen', 'Dokumen tindak lanjut', row.document) }}>Terima</button></div> : '—'}</td></tr> })}</tbody></table>{!rows.length && <p className="empty-state">Belum ada dokumen untuk diverifikasi.</p>}</div></section></>
  }
  if (page === 'archives') {
    const rows = filterRows(data.archives, ['standard', 'clause', 'title', 'department', 'pic', 'note'])
    const folders = [...new Map(rows.map((row) => [`${row.standard}|${row.clause}`, { standard: row.standard, clause: row.clause, title: row.title, items: rows.filter((item) => item.standard === row.standard && item.clause === row.clause) }])).values()]
    content = <><div className="page-title-row"><div><h1 className="page-title">Arsip Dokumen Audit</h1><p className="page-subtitle">Telusuri dokumen dalam folder standar ISO dan klausul.</p></div>{['spi', 'iso'].includes(user.role) && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Tambah dokumen</button>}</div><section className="panel"><div className="toolbar"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari standar, klausul, atau nama dokumen" /></div><div className="archive-gallery">{folders.map((folder) => <button className="archive-folder-tile local-folder" key={`${folder.standard}-${folder.clause}`} onClick={() => openDetail('archive-folder', folder)}><span className="archive-folder-icon" /><span className="archive-folder-standard">{folder.standard}</span><strong>Klausul {folder.clause}</strong><span className="archive-folder-description">{folder.title}</span><span className="archive-folder-count">{folder.items.length} dokumen</span></button>)}</div>{!folders.length && <p className="empty-state">Folder arsip belum tersedia. Unggah dokumen untuk unit Anda.</p>}</section></>
  }
  if (page === 'archive-folder' && selectedItem) {
    const rows = data.archives.filter((item) => item.standard === selectedItem.standard && item.clause === selectedItem.clause)
    content = <><div className="page-title-row"><div><div className="breadcrumb"><button onClick={() => go('archives')}>Arsip Dokumen</button><span>/</span><span>{selectedItem.standard}</span><span>/</span><span>Klausul {selectedItem.clause}</span></div><h1 className="page-title">{selectedItem.standard} · Klausul {selectedItem.clause}</h1><p className="page-subtitle">{selectedItem.title}</p></div><div className="action-buttons"><button className="button-secondary" onClick={() => go('archives')}>← Semua folder</button>{['spi', 'iso'].includes(user.role) && <button className="button-primary" onClick={() => setModal({ type: 'archives', defaults: { standard: selectedItem.standard, clause: selectedItem.clause, department: user.department || '', availability: 'Ada' } })}>＋ Tambah dokumen</button>}</div></div><section className="panel"><div className="section-heading"><h2>Dokumen dalam folder ({rows.length})</h2></div><DataTable rows={rows} columns={['title', 'department', 'pic', 'availability', 'note', 'fileName']} onEdit={['spi', 'iso'].includes(user.role) ? (item) => setModal({ type: 'archives', item }) : null} /></section></>
  }
  if (page === 'certificates') {
    const rows = data.certificates.filter((item) => !search || ['standard', 'title', 'number', 'issuer', 'department'].some((field) => String(item[field] || '').toLowerCase().includes(search.toLowerCase()))).filter((item) => { const expired = item.expiryDate && item.expiryDate < today; const soon = item.expiryDate && !expired && (new Date(item.expiryDate) - new Date(today)) / 86400000 <= 90; return !statusFilter || (statusFilter === 'expired' ? expired : statusFilter === 'soon' ? soon : !expired && !soon) })
    content = <><div className="page-title-row"><div><h1 className="page-title">Sertifikat ISO</h1><p className="page-subtitle">Pantau dokumen dan masa berlaku sertifikat.</p></div>{['spi', 'iso'].includes(user.role) && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Tambah sertifikat</button>}</div><section className="panel"><div className="toolbar"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, nomor, penerbit, standar" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Semua masa berlaku</option><option value="active">Aktif</option><option value="soon">Akan kedaluwarsa</option><option value="expired">Kedaluwarsa</option></select><button className="button-secondary" onClick={() => { setSearch(''); setStatusFilter('') }}>Reset</button></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Standar</th><th>Nama sertifikat</th><th>Bagian</th><th>Nomor</th><th>Penerbit</th><th>Tanggal terbit</th><th>Kedaluwarsa</th><th>Status</th><th>Berkas</th><th>Aksi</th></tr></thead><tbody>{rows.map((item) => { const expired = item.expiryDate && item.expiryDate < today; const soon = item.expiryDate && !expired && (new Date(item.expiryDate) - new Date(today)) / 86400000 <= 90; const canEdit = user.role === 'spi' || (user.role === 'iso' && item.department === user.department); return <tr key={item.id}><td>{item.standard}</td><td><button className="text-button" onClick={() => openDetail('certificate-detail', item)}>{item.title}</button></td><td>{item.department || 'Umum'}</td><td>{item.number || '—'}</td><td>{item.issuer || '—'}</td><td>{item.issueDate || '—'}</td><td>{item.expiryDate || 'Belum dicatat'}</td><td><Badge>{expired ? 'Kedaluwarsa' : soon ? 'Akan Kedaluwarsa' : 'Aktif'}</Badge></td><td>{item.fileUrl ? <a href={item.fileUrl} download>Unduh</a> : item.fileName || '—'}</td><td>{canEdit && <button className="button-secondary" onClick={() => setModal({ type: page, item })}>Ubah</button>}</td></tr> })}</tbody></table>{!rows.length && <p className="empty-state">Belum ada sertifikat yang tercatat.</p>}</div></section></>
  }
  if (page === 'certificate-detail' && selectedItem) {
    const expired = selectedItem.expiryDate && selectedItem.expiryDate < today
    const soon = selectedItem.expiryDate && !expired && (new Date(selectedItem.expiryDate) - new Date(today)) / 86400000 <= 90
    const canEdit = user.role === 'spi' || (user.role === 'iso' && selectedItem.department === user.department)
    content = <><div className="page-title-row"><div><h1 className="page-title">{selectedItem.title}</h1><p className="page-subtitle">{selectedItem.standard}</p></div><div className="action-buttons"><button className="button-secondary" onClick={() => go('certificates')}>Kembali</button>{canEdit && <button className="button-primary" onClick={() => setModal({ type: 'certificates', item: selectedItem })}>Ubah</button>}</div></div><section className="panel"><div className="detail-grid">{[['Bagian', selectedItem.department || 'Umum'], ['Nomor sertifikat', selectedItem.number], ['Lembaga penerbit', selectedItem.issuer], ['Tanggal terbit', selectedItem.issueDate], ['Tanggal kedaluwarsa', selectedItem.expiryDate], ['Masa berlaku', expired ? 'Kedaluwarsa' : soon ? 'Akan kedaluwarsa dalam 90 hari' : 'Aktif'], ['Berkas', selectedItem.fileName || 'Belum ada file'], ['Keterangan', selectedItem.description || '—']].map(([label, value]) => <div className="detail-item" key={label}><div className="detail-label">{label}</div><div className="detail-value">{label === 'Masa berlaku' ? <Badge>{value}</Badge> : value || '—'}</div></div>)}</div>{selectedItem.fileUrl && <div className="form-actions"><a className="button-primary" href={selectedItem.fileUrl} download>Unduh sertifikat</a></div>}</section></>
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
    content = <><div className="heading"><div><h1>Laporan dan Rekap</h1><p>Ringkasan temuan, dokumen, arsip, dan sertifikat berdasarkan data SIGRASI.</p></div><div className="action-buttons"><button className="button-primary" onClick={exportCsv}>Ekspor CSV</button><button className="button-secondary" onClick={() => window.print()}>Cetak / Simpan PDF</button></div></div><section className="panel report-filters"><label>Dari<input name="from" type="date" value={reportFilters.from} onChange={updateReportFilter} /></label><label>Sampai<input name="to" type="date" value={reportFilters.to} onChange={updateReportFilter} /></label><label>Standar<select name="standard" value={reportFilters.standard} onChange={updateReportFilter}><option value="">Semua standar</option>{data.standards.map((item) => <option key={item.id}>{item.code}</option>)}</select></label><label>Unit<select name="department" value={reportFilters.department} onChange={updateReportFilter}><option value="">Semua unit</option>{data.departments.map((item) => <option key={item.id}>{item.name}</option>)}</select></label><label>Status<select name="status" value={reportFilters.status} onChange={updateReportFilter}><option value="">Semua status</option>{['Open', 'On Progress', 'Closed'].map((item) => <option key={item}>{item}</option>)}</select></label><button className="button-secondary" onClick={() => setReportFilters({ standard: '', department: '', status: '', from: '', to: '' })}>Reset</button></section><section className="stats-grid"><Stat label="Total temuan" value={reportRows.length} /><Stat label="Open" value={count('Open')} /><Stat label="On Progress" value={count('On Progress')} /><Stat label="Closed" value={count('Closed')} /></section><section className="report-grid">{[['Temuan per standar', data.standards.map((row) => [row.code, reportRows.filter((item) => item.standard === row.code).length])], ['Temuan per unit kerja', data.departments.map((row) => [row.name, reportRows.filter((item) => item.department === row.name).length])]].map(([title, rows]) => <article className="panel" key={title}><h2>{title}</h2>{rows.map(([label, value]) => <div className="chart-row" key={label}><span className="chart-label">{label}</span><div className="chart-track"><div className="chart-fill" style={{ width: `${reportRows.length ? value / reportRows.length * 100 : 0}%` }} /></div><span className="chart-value">{value}</span></div>)}</article>)}</section><DataTable rows={reportRows} columns={['number', 'title', 'standard', 'department', 'auditDate', 'dueDate', 'status']} /></>
  }
  if (page === 'notifications') {
    const notifications = data.notifications.filter((item) => item.userId === user.id)
    content = <><div className="heading"><div><h1>Notifikasi</h1><p>Pembaruan terbaru terkait temuan dan dokumen.</p></div><button className="button-secondary" onClick={async () => { try { await api.post('/notifications/read-all'); setData((current) => ({ ...current, notifications: current.notifications.map((row) => row.userId === user.id ? { ...row, read: true } : row) })) } catch (error) { setApiMessage(error.response?.data?.message || 'Notifikasi gagal diperbarui.') } }}>Tandai semua dibaca</button></div><div className="notification-page-list">{notifications.map((row) => <article className={`panel notification-card ${row.read ? '' : 'unread'}`} key={row.id}><span>♧</span><div><strong>{row.title}</strong><p>{row.detail}</p><small>{row.date}</small></div><button className="button-secondary" onClick={() => updateRow('notifications', row.id, { read: !row.read })}>{row.read ? 'Tandai belum dibaca' : 'Tandai dibaca'}</button></article>)}</div>{!notifications.length && <p className="empty-state">Belum ada notifikasi.</p>}</>
  }
  if (page === 'activities') content = <><div className="heading"><div><h1>Riwayat Aktivitas</h1><p>Catatan perubahan penting di SIGRASI.</p></div></div><DataTable rows={data.activities} columns={['date', 'user', 'action', 'object', 'detail']} /></>
  if (['users', 'standards', 'departments'].includes(page)) {
    const rows = data[page]
    const columns = page === 'users' ? ['name', 'username', 'email', 'role', 'department', 'active'] : page === 'standards' ? ['code', 'name', 'active'] : ['code', 'name', 'head']
    content = <><div className="page-title-row"><div><h1 className="page-title">{pageTitles[page]}</h1><p className="page-subtitle">{page === 'users' ? 'Daftar akun Tim SPI dan Tim ISO.' : page === 'standards' ? 'Standar yang digunakan untuk klasifikasi audit.' : 'Daftar bagian dan unit kerja.'}</p></div>{user.role === 'spi' && <button className="button-primary" onClick={() => setModal({ type: page })}>＋ Tambah</button>}</div><DataTable rows={rows} columns={columns} onEdit={user.role === 'spi' ? (item) => setModal({ type: page, item }) : null} /></>
  }

  return <><div className={`mobile-overlay ${sidebarOpen ? 'is-open' : ''}`} onClick={() => setSidebarOpen(false)} /><aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`}><button className="brand-row brand-button" onClick={() => go('dashboard')}><span className="brand-mark"><img src={logo} alt="" /></span><span><span className="brand-name">SIGRASI</span><br /><span className="brand-caption">Sistem Manajemen Terintegrasi</span></span></button>{visibleMenuGroups.map((group) => <div key={group.title}><div className="nav-section">{group.title}</div>{group.items.map(([key, label, icon]) => <button key={key} className={`nav-link ${page === key ? 'is-active' : ''}`} onClick={() => go(key)}><span className="nav-icon">{icon}</span>{label}{key === 'notifications' && unread > 0 && <span className="nav-count">{unread}</span>}</button>)}</div>)}<div className="sidebar-bottom">SIGRASI · {new Date().getFullYear()}<br />Manajemen dokumen dan audit ISO</div></aside>
    <div className="app-shell"><header className="app-header"><div className="header-left"><button className="menu-toggle" type="button" aria-label="Buka navigasi" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button><button className="header-brand" onClick={() => go('dashboard')}><span className="brand-mark"><img src={logo} alt="" /></span><span><span className="brand-name">SIGRASI</span><small>Sistem Manajemen Terintegrasi</small></span></button></div><nav className="top-nav" aria-label="Navigasi utama">{[['dashboard', 'Dashboard'], ['findings', 'Temuan Audit'], ['archives', 'Arsip Dokumen'], ['certificates', 'Sertifikat'], ['reports', 'Laporan']].map(([key, label]) => <button key={key} className={page === key ? 'is-active' : ''} onClick={() => go(key)}>{label}</button>)}</nav><nav className="breadcrumb app-breadcrumb"><button onClick={() => go('dashboard')}>Beranda</button><span>/</span><span className="breadcrumb-current">{pageTitles[page]}</span></nav><div className="header-actions"><div className="header-profile"><div className="profile-text"><div className="profile-name">{user.name}</div><div className="profile-meta">{user.department || (user.role === 'spi' ? 'TIM SPI' : 'TIM ISO')} · <span className="role-chip">TIM {user.role.toUpperCase()}</span></div></div></div><button className="notification-button" onClick={() => go('notifications')} aria-label="Notifikasi">♧{unread > 0 && <span className="notification-dot" />}</button><button className="logout-button" onClick={logout}>Keluar</button></div></header><main className="page-content">{apiMessage && <p className="api-status" role="status">{apiMessage}</p>}{content}</main></div>
    {modal && <DataModal type={modal.type} item={modal.item} defaults={modal.defaults} data={data} user={user} onClose={() => setModal(null)} onSave={save} />}
  </>
}

export default App
