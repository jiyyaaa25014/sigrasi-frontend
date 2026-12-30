import { useState } from 'react'
import { today } from '../data/sigrasiData.js'
import api from '../services/api.js'

function archiveClauseOptions(data, standard) {
  const options = new Map()
  for (const archive of data.archives.filter((row) => row.standard === standard && row.clause)) {
    const number = String(archive.clause)
    options.set(number, { value: number, label: `${number} · ${archive.clauseName || archive.title}` })
  }
  for (const clause of data.standards.find((row) => row.code === standard)?.clauses || []) {
    const number = String(clause.number)
    options.set(number, { value: number, label: `${number} · ${clause.name}` })
  }
  return [...options.values()].sort((a, b) => a.value.localeCompare(b.value, 'id', { numeric: true }))
}

function ArchiveClauseField({ standard, value, options, onChange, onClauseAdded }) {
  const [adding, setAdding] = useState(false)
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  async function addClause() {
    if (!number.trim() || !name.trim()) {
      setMessage('Isi nomor dan nama klausul terlebih dahulu.')
      return
    }
    setSaving(true)
    setMessage('')
    try {
      const response = await api.post('/master/klausul-iso', { standard, number: number.trim(), name: name.trim() })
      const clause = response.data.data
      onClauseAdded(standard, clause)
      onChange({ target: { name: 'clause', value: String(clause.number) } })
      setAdding(false)
      setNumber('')
      setName('')
    } catch (error) {
      setMessage(error.response?.data?.message || 'Klausul gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }
  return <div className="archive-clause-field">
    <Field label="Klausul" name="clause" value={value} options={options} onChange={onChange} required={false} disabled={!standard || !options.length} emptyLabel={!standard ? 'Pilih standar ISO lebih dahulu' : 'Belum ada klausul'} />
    {standard && <button type="button" className="text-button" onClick={() => { setAdding(!adding); setMessage('') }}>{adding ? 'Batal tambah klausul' : '＋ Tambah klausul'}</button>}
    {adding && <div className="archive-clause-add">
      <label>Nomor klausul<input value={number} onChange={(event) => setNumber(event.target.value)} placeholder="Contoh 4.3" /></label>
      <label>Nama klausul<input value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button type="button" className="button-secondary" disabled={saving} onClick={addClause}>{saving ? 'Menyimpan…' : 'Simpan klausul'}</button>
      {message && <small role="alert">{message}</small>}
    </div>}
  </div>
}

function Field({ label, name, value, onChange, type = 'text', options, required = true, wide = false, emptyLabel, multiple = false, disabled = false }) {
  if (multiple) {
    const selected = Array.isArray(value) ? value : []
    return <fieldset className="form-field wide unit-multiselect">
      <legend>{label}</legend>
      <div className="unit-multiselect-options">
        {options?.length ? options.map((option) => {
          const checked = selected.includes(option.value)
          return <label className="unit-option" key={option.value}>
            <input type="checkbox" checked={checked} onChange={() => onChange({ target: { name, value: checked ? selected.filter((entry) => entry !== option.value) : [...selected, option.value] } })} />
            <span>{option.label}</span>
          </label>
        }) : <span className="muted">Belum ada unit kerja.</span>}
      </div>
      <small className="muted">{selected.length} unit dipilih</small>
    </fieldset>
  }
  return <div className={`form-field ${wide ? 'wide' : ''}`}><label htmlFor={name}>{label}</label>{options ? <select id={name} name={name} value={multiple ? (value || []) : value} onChange={onChange} required={required} multiple={multiple} disabled={disabled}><option value="" disabled>{options.length ? `Pilih ${label.toLowerCase()}` : emptyLabel || 'Belum ada pilihan tersedia'}</option>{options.map((option) => <option key={option.value ?? option} value={option.value ?? option}>{option.label ?? option}</option>)}</select> : type === 'textarea' ? <textarea id={name} name={name} value={value} onChange={onChange} required={required} rows="3" /> : type === 'file' ? <><input id={name} name={name} type="file" onChange={onChange} required={required} accept={name === 'documentation' ? '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx' : '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx'} />{value && <small className="muted">Dipilih: {value}</small>}</> : <input id={name} name={name} type={type} value={value} onChange={onChange} placeholder={name === 'version' ? 'Contoh Rev. 0 atau v1.0' : undefined} maxLength={name === 'version' ? 50 : undefined} required={required} />}</div>
}

export default function DataModal({ type, item, defaults, data, user, onClose, onSave, onClauseAdded }) {
  const configs = {
    findings: { title: 'Temuan Audit', fields: [['title', 'Uraian / Judul Temuan'], ['standard', 'Standar ISO', 'select', data.standards.map((row) => row.code)], ['clause', 'Klausul'], ['department', 'Unit Kerja', 'select', data.departments.map((row) => row.name)], ['pic', 'Nama Auditor'], ['auditDate', 'Tanggal Audit', 'date'], ['dueDate', 'Due Date', 'date'], ['location', 'Lokasi Spesifik Temuan'], ['description', 'Rekomendasi Perbaikan dari SPI', 'textarea'], ['documentation', 'Lampiran Dokumentasi (opsional)', 'file']] },
    followups: { title: 'Unggah Tindak Lanjut', fields: [['findingId', 'Temuan', 'select', data.findings.map((row) => ({ value: row.id, label: `${row.number} · ${row.title}` }))], ['document', 'Nama dokumen'], ['recommendation', 'Uraian Tindak Lanjut', 'textarea'], ['fileName', 'Pilih berkas', 'file'], ['uploader', 'Nama pengunggah'], ['note', 'Catatan', 'textarea']] },
    archives: { title: 'Arsip Dokumen ISO', fields: [['standard', 'Standar ISO', 'select', data.standards.filter((row) => row.active !== false).map((row) => ({ value: row.code, label: row.name || row.code }))], ['clause', 'Klausul', 'select', []], ['title', 'Nama dokumen'], ['number', 'Nomor dokumen'], ['departments', 'Unit Kerja terkait (pilih satu atau lebih)', 'select', data.departments.map((row) => ({ value: row.name, label: row.name })), true], ['pic', 'PIC terkait'], ['documentStatus', 'Status Dokumen', 'select', ['Berlaku', 'Tidak Berlaku']], ['version', 'Versi / Rev'], ['fileName', 'Pilih berkas', 'file']] },
    certificates: { title: 'Sertifikat ISO', fields: [['standard', 'Standar ISO', 'select', data.standards.map((row) => row.code)], ['title', 'Nama sertifikat'], ['number', 'Nomor sertifikat'], ['issuer', 'Lembaga penerbit'], ['issueDate', 'Tanggal terbit', 'date'], ['expiryDate', 'Tanggal kedaluwarsa', 'date'], ['fileName', 'Pilih berkas', 'file']] },
    users: { title: 'Pengguna', fields: [['name', 'Nama lengkap'], ['username', 'Username'], ['email', 'Email', 'email'], ['password', 'Password', 'password'], ['role', 'Role', 'select', ['iso', 'spi']], ['department', 'Unit Kerja', 'select', data.departments.map((row) => row.name)], ['active', 'Status akses', 'select', [{ value: true, label: 'Aktif' }, { value: false, label: 'Nonaktif' }]]] },
    standards: { title: 'Standar ISO', fields: [['code', 'Kode standar'], ['name', 'Nama standar'], ['active', 'Status', 'select', [{ value: true, label: 'Aktif' }, { value: false, label: 'Nonaktif' }]]] },
    departments: { title: 'Unit Kerja', fields: [['code', 'Kode unit'], ['name', 'Nama unit'], ['head', 'Kepala / PIC unit']] },
  }
  const config = { ...configs[type] }
  if (type === 'followups' && user?.role === 'iso') {
    config.fields = config.fields.filter(([name]) => !['uploader', 'note'].includes(name))
  }
  const noFindingsForUnit = type === 'followups' && user?.role === 'iso' && data.findings.length === 0
  const initial = {
    ...Object.fromEntries(config.fields.map(([name, , kind, choices, multiple]) => [name, multiple ? [] : kind === 'select' ? (choices?.[0]?.value ?? choices?.[0] ?? '') : name === 'auditDate' ? today : ''])),
    ...(defaults || {}),
    ...(type === 'findings' && !item && !defaults?.department ? { department: '' } : {}),
    ...(item || {}),
    ...(type === 'users' ? { password: '', active: item?.active ?? true } : {}),
    ...(type === 'archives' ? { standard: item?.standard || defaults?.standard || '', clause: item?.clause || defaults?.clause || '', documentStatus: item?.documentStatus || (item ? (item.availability === 'Ada' ? 'Berlaku' : 'Tidak Berlaku') : 'Berlaku'), departments: item?.departments || (item?.department && item.department !== 'Umum' ? item.department.split(',').map((name) => name.trim()) : []) } : {}),
  }
  const [form, setForm] = useState(initial)
  function change(event) {
    const field = event.target
    setForm((current) => ({ ...current, [field.name]: field.type === 'file' ? field.files?.[0]?.name || '' : field.multiple ? Array.from(field.selectedOptions, (option) => option.value) : field.name === 'findingId' ? Number(field.value) : field.value, ...(field.name === 'standard' && type === 'archives' ? { clause: '' } : {}), ...(field.type === 'file' ? { fileObject: field.files?.[0] || null } : {}) }))
  }
  async function submit(event) {
    event.preventDefault()
    const saved = await onSave(type, { ...form, id: item?.id ?? Date.now(), ...(type === 'findings' && !item ? { number: `F-${new Date().getFullYear()}-${String(data.findings.length + 1).padStart(3, '0')}`, status: 'On Progress' } : {}), ...(type === 'followups' && !item ? { uploadedAt: today, status: 'Menunggu Verifikasi' } : {}) })
    if (saved !== false) onClose()
  }
  return <div className="local-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className={`local-modal panel ${type === 'archives' ? 'archive-form-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="section-heading"><h2 id="modal-title">{item?.id ? 'Ubah' : 'Tambah'} {config.title}</h2><button className="icon-button" type="button" onClick={onClose} aria-label="Tutup">×</button></div><form onSubmit={submit}><div className="form-grid">{config.fields.map(([name, label, kind, choices, multiple]) => { if (name === 'clause' && type === 'archives') return <ArchiveClauseField key={form.standard || 'none'} standard={form.standard} value={form.clause} options={archiveClauseOptions(data, form.standard)} onChange={change} onClauseAdded={onClauseAdded} />; const options = choices; return <Field key={name} name={name} label={name === 'password' && item ? 'Password baru (opsional)' : label} type={kind} value={form[name] ?? ''} onChange={change} required={type === 'archives' && ['number', 'pic', 'note', 'version'].includes(name) ? false : name === 'password' ? !item : ['code', 'departments', 'clause', 'location', 'documentation'].includes(name) || (name === 'fileName' && type === 'followups') ? false : kind !== 'file' || type === 'followups'} options={options?.map((choice) => typeof choice === 'object' ? choice : ({ value: choice, label: choice }))} emptyLabel={name === 'findingId' ? `Belum ada temuan untuk unit ${user?.department || 'Anda'}` : name === 'clause' ? 'Pilih standar ISO lebih dahulu' : undefined} disabled={name === 'clause' && type === 'archives' && !form.standard} multiple={multiple} wide={kind === 'textarea'} /> })}</div>{type === 'findings' && <><p className="muted">Lampiran opsional: PDF, JPG, PNG, WebP, DOCX, atau XLSX, maksimal 20 MB.</p>{item?.documentationFileName && <p className="muted">Lampiran saat ini: {item.documentationFileName}. Pilih berkas baru hanya jika ingin menggantinya.</p>}</>}{noFindingsForUnit && <p className="form-help" role="status">Belum ada temuan yang ditugaskan ke unit {user.department || 'Anda'}. Tim SPI perlu membuat temuan dan memilih unit ini terlebih dahulu agar tindak lanjut dapat diunggah.</p>}{type === 'users' && item && <p className="muted">Kosongkan password jika tidak ingin menggantinya.</p>}{type === 'certificates' && user?.role === 'iso' && <p className="muted">Sertifikat akan otomatis disimpan untuk unit {user.department || 'Anda'}.</p>}{type === 'followups' && user?.role === 'iso' && !noFindingsForUnit && <p className="muted">Dokumen akan dikaitkan ke unit {user.department || 'Anda'} melalui temuan yang dipilih.</p>}<div className="local-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Batal</button><button className="button-primary" type="submit" disabled={noFindingsForUnit}>Simpan</button></div></form></section></div>
}
