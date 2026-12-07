import { useState } from 'react'
import { today } from '../data/sigrasiData.js'

function Field({ label, name, value, onChange, type = 'text', options, required = true, wide = false, emptyLabel }) {
  return <div className={`form-field ${wide ? 'wide' : ''}`}><label htmlFor={name}>{label}</label>{options ? <select id={name} name={name} value={value} onChange={onChange} required={required}><option value="" disabled>{options.length ? `Pilih ${label.toLowerCase()}` : emptyLabel || 'Belum ada pilihan tersedia'}</option>{options.map((option) => <option key={option.value ?? option} value={option.value ?? option}>{option.label ?? option}</option>)}</select> : type === 'textarea' ? <textarea id={name} name={name} value={value} onChange={onChange} required={required} rows="3" /> : type === 'file' ? <><input id={name} name={name} type="file" onChange={onChange} required={required} accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" />{value && <small className="muted">Dipilih: {value}</small>}</> : <input id={name} name={name} type={type} value={value} onChange={onChange} required={required} />}</div>
}

export default function DataModal({ type, item, defaults, data, user, onClose, onSave }) {
  const configs = {
    findings: { title: 'Temuan Audit', fields: [['title', 'Judul Temuan'], ['standard', 'Standar ISO', 'select', data.standards.map((row) => row.code)], ['clause', 'Klausul'], ['department', 'Unit Kerja', 'select', data.departments.map((row) => row.name)], ['pic', 'PIC / Penanggung Jawab'], ['auditDate', 'Tanggal Audit', 'date'], ['dueDate', 'Due Date', 'date'], ['description', 'Deskripsi Temuan', 'textarea']] },
    followups: { title: 'Unggah Tindak Lanjut', fields: [['findingId', 'Temuan', 'select', data.findings.map((row) => ({ value: row.id, label: `${row.number} · ${row.title}` }))], ['document', 'Nama dokumen'], ['fileName', 'Pilih berkas', 'file'], ['uploader', 'Nama pengunggah'], ['note', 'Catatan', 'textarea']] },
    archives: { title: 'Dokumen Arsip Audit', fields: [['standard', 'Standar ISO', 'select', data.standards.map((row) => row.code)], ['clause', 'Klausul'], ['title', 'Nama dokumen'], ['department', 'Unit Kerja', 'select', data.departments.map((row) => row.name)], ['pic', 'PIC'], ['availability', 'Ketersediaan', 'select', ['Ada', 'Perlu Diperbarui', 'Belum Tersedia']], ['fileName', 'Pilih berkas', 'file'], ['note', 'Keterangan', 'textarea']] },
    certificates: { title: 'Sertifikat ISO', fields: [['standard', 'Standar ISO', 'select', data.standards.map((row) => row.code)], ['title', 'Nama sertifikat'], ['number', 'Nomor sertifikat'], ['issuer', 'Lembaga penerbit'], ['issueDate', 'Tanggal terbit', 'date'], ['expiryDate', 'Tanggal kedaluwarsa', 'date'], ['fileName', 'Pilih berkas', 'file']] },
    users: { title: 'Pengguna', fields: [['name', 'Nama lengkap'], ['username', 'Username'], ['email', 'Email', 'email'], ['password', 'Password', 'password'], ['role', 'Role', 'select', ['iso', 'spi']], ['department', 'Unit Kerja', 'select', data.departments.map((row) => row.name)], ['active', 'Status akses', 'select', [{ value: true, label: 'Aktif' }, { value: false, label: 'Nonaktif' }]]] },
    standards: { title: 'Standar ISO', fields: [['code', 'Kode standar'], ['name', 'Nama standar'], ['active', 'Status', 'select', [{ value: true, label: 'Aktif' }, { value: false, label: 'Nonaktif' }]]] },
    departments: { title: 'Unit Kerja', fields: [['code', 'Kode unit'], ['name', 'Nama unit'], ['head', 'Kepala / PIC unit']] },
  }
  const config = { ...configs[type] }
  if (type === 'archives' && user?.role === 'iso') {
    config.fields = config.fields.filter(([name]) => !['department', 'pic'].includes(name))
  }
  if (type === 'followups' && user?.role === 'iso') {
    config.fields = config.fields.filter(([name]) => !['uploader', 'note'].includes(name))
  }
  const noFindingsForUnit = type === 'followups' && user?.role === 'iso' && data.findings.length === 0
  const initial = {
    ...Object.fromEntries(config.fields.map(([name, , kind, choices]) => [name, kind === 'select' ? (choices?.[0]?.value ?? choices?.[0] ?? '') : name === 'auditDate' ? today : ''])),
    ...(defaults || {}),
    ...(item || {}),
    ...(type === 'users' ? { password: '', active: item?.active ?? true } : {}),
  }
  const [form, setForm] = useState(initial)
  function change(event) {
    const field = event.target
    setForm((current) => ({ ...current, [field.name]: field.type === 'file' ? field.files?.[0]?.name || '' : field.name === 'findingId' ? Number(field.value) : field.value, ...(field.type === 'file' ? { fileObject: field.files?.[0] || null } : {}) }))
  }
  async function submit(event) {
    event.preventDefault()
    const saved = await onSave(type, { ...form, id: item?.id ?? Date.now(), ...(type === 'findings' && !item ? { number: `F-${new Date().getFullYear()}-${String(data.findings.length + 1).padStart(3, '0')}`, status: 'Open' } : {}), ...(type === 'followups' && !item ? { uploadedAt: today, status: 'Menunggu Verifikasi' } : {}) })
    if (saved !== false) onClose()
  }
  return <div className="local-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="local-modal panel" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="section-heading"><h2 id="modal-title">{item?.id ? 'Ubah' : 'Tambah'} {config.title}</h2><button className="icon-button" type="button" onClick={onClose} aria-label="Tutup">×</button></div><form onSubmit={submit}><div className="form-grid">{config.fields.map(([name, label, kind, choices]) => <Field key={name} name={name} label={name === 'password' && item ? 'Password baru (opsional)' : label} type={kind} value={form[name] ?? ''} onChange={change} required={name === 'password' ? !item : name === 'code' && type === 'departments' ? false : kind !== 'file' || type === 'followups'} options={choices?.map((choice) => typeof choice === 'object' ? choice : ({ value: choice, label: choice }))} emptyLabel={name === 'findingId' ? `Belum ada temuan untuk unit ${user?.department || 'Anda'}` : undefined} wide={kind === 'textarea'} />)}</div>{noFindingsForUnit && <p className="form-help" role="status">Belum ada temuan yang ditugaskan ke unit {user.department || 'Anda'}. Tim SPI perlu membuat temuan dan memilih unit ini terlebih dahulu agar tindak lanjut dapat diunggah.</p>}{type === 'users' && item && <p className="muted">Kosongkan password jika tidak ingin menggantinya.</p>}{type === 'archives' && user?.role === 'iso' && <p className="muted">Arsip akan otomatis disimpan untuk unit {user.department || 'Anda'}.</p>}{type === 'certificates' && user?.role === 'iso' && <p className="muted">Sertifikat akan otomatis disimpan untuk unit {user.department || 'Anda'}.</p>}{type === 'followups' && user?.role === 'iso' && !noFindingsForUnit && <p className="muted">Dokumen akan dikaitkan ke unit {user.department || 'Anda'} melalui temuan yang dipilih.</p>}<div className="local-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Batal</button><button className="button-primary" type="submit" disabled={noFindingsForUnit}>Simpan</button></div></form></section></div>
}
