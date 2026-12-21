import { useEffect, useRef, useState } from 'react'
import api from '../services/api.js'

function certificateStatus(item, today) {
  if (!item.expiryDate) return 'Belum dicatat'
  if (item.expiryDate < today) return 'Kedaluwarsa'
  return (new Date(item.expiryDate) - new Date(today)) / 86400000 <= 90 ? 'Akan Kedaluwarsa' : 'Aktif'
}

function useCertificateFile(id, enabled) {
  const [file, setFile] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!enabled) return undefined
    const controller = new AbortController()
    let url
    let active = true
    api.get(`/sertifikat/${id}/file`, { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (!active) return
        url = URL.createObjectURL(data)
        setFile({ url, type: data.type })
      })
      .catch(() => { if (active) setError(true) })
    return () => { active = false; controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [id, enabled])
  return { file, error }
}

function PaperPlaceholder({ standard }) {
  return <div className="certificate-paper" aria-label="Pratinjau pengganti">
    <span className="paper-seal">ISO</span>
    <strong>SERTIFIKAT</strong>
    <b>{String(standard || 'ISO').replace(/ISO\s*(\d+)/i, 'ISO $1')}</b>
    <i /><i /><i />
  </div>
}

function CertificateThumbnail({ item }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!item.fileUrl) return undefined
    if (!('IntersectionObserver' in window)) {
      const timer = window.setTimeout(() => setVisible(true), 0)
      return () => window.clearTimeout(timer)
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect() }
    }, { rootMargin: '150px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [item.fileUrl])
  const { file } = useCertificateFile(item.id, visible && Boolean(item.fileUrl))
  return <div className="certificate-thumbnail" ref={ref} aria-hidden="true">
    {file?.type === 'application/pdf' ? <iframe tabIndex={-1} title="Halaman pertama sertifikat" src={`${file.url}#page=1&toolbar=0&navpanes=0&scrollbar=0&view=Fit`} />
      : file?.type.startsWith('image/') ? <img src={file.url} alt="" /> : <PaperPlaceholder standard={item.standard} />}
  </div>
}

async function downloadCertificate(item, onError) {
  try {
    const { data } = await api.get(`/sertifikat/${item.id}/file`, { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    const link = document.createElement('a')
    link.href = url
    link.download = item.fileName || `${item.title}.pdf`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    onError('Berkas sertifikat gagal diunduh.')
  }
}

function CertificatePreview({ item, today, onClose, onError }) {
  const dialog = useRef(null)
  const { file, error } = useCertificateFile(item.id, Boolean(item.fileUrl))
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="certificate-dialog" onCancel={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <header><div><h2>{item.title}</h2><small>{item.standard}</small></div><button type="button" className="icon-button" onClick={onClose} aria-label="Tutup pratinjau">×</button></header>
    <div className="certificate-dialog-content">
      <div className="certificate-full-preview">
        {file?.type === 'application/pdf' ? <iframe title={`Pratinjau ${item.title}`} src={file.url} />
          : file?.type.startsWith('image/') ? <img src={file.url} alt={item.title} />
            : !item.fileUrl || error ? <><PaperPlaceholder standard={item.standard} /><p>{error ? 'Pratinjau gagal dimuat.' : 'Berkas belum tersedia.'}</p></> : <p>Memuat pratinjau…</p>}
      </div>
      <dl className="certificate-details">{[['Nomor', item.number], ['Penerbit', item.issuer], ['Bagian', item.department || 'Umum'], ['Tanggal terbit', item.issueDate], ['Kedaluwarsa', item.expiryDate], ['Status', certificateStatus(item, today)]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
    </div>
    <footer><button className="button-secondary" type="button" onClick={onClose}>Tutup</button><button className="button-primary" type="button" disabled={!item.fileUrl} onClick={() => downloadCertificate(item, onError)}>{file?.type.startsWith('image/') ? 'Unduh berkas' : 'Unduh PDF'}</button></footer>
  </dialog>
}

function CertificateCard({ item, today, canManage, onView, onEdit, onDelete, onError }) {
  const [menu, setMenu] = useState(false)
  const menuRef = useRef(null)
  const status = certificateStatus(item, today)
  useEffect(() => {
    if (!menu) return undefined
    function outside(event) { if (!menuRef.current?.contains(event.target)) setMenu(false) }
    function escape(event) { if (event.key === 'Escape') setMenu(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [menu])
  return <article className="certificate-card">
    <div className="certificate-card-content">
      <span className="certificate-card-heading"><span className="certificate-pdf-icon">PDF</span><strong title={item.title}>{item.title}</strong></span>
      <CertificateThumbnail item={item} />
      <span className="certificate-card-footer"><b>{String(item.standard || 'ISO').replace(/ISO\s*(\d+)/i, 'ISO $1')}</b><span className={`certificate-state ${status === 'Aktif' ? 'active' : 'warning'}`}>{status}</span><small>Kedaluwarsa {item.expiryDate || '—'}</small></span>
    </div>
    <button type="button" className="certificate-card-open" onClick={() => onView(item)} aria-label={`Pratinjau ${item.title}`} />
    <div className="certificate-menu" ref={menuRef}>
      <button type="button" className="certificate-menu-toggle" aria-label={`Menu ${item.title}`} aria-expanded={menu} onClick={() => setMenu(!menu)}>⋮</button>
      {menu && <div className="certificate-menu-list">
        <button type="button" onClick={() => { setMenu(false); onView(item) }}>Lihat</button>
        <button type="button" disabled={!item.fileUrl} onClick={() => { setMenu(false); downloadCertificate(item, onError) }}>Unduh</button>
        {canManage && <><button type="button" onClick={() => { setMenu(false); onEdit(item) }}>Ubah</button><button type="button" className="danger" onClick={() => { setMenu(false); onDelete(item) }}>Hapus</button></>}
      </div>}
    </div>
  </article>
}

export default function CertificateGrid({ items, today, canManage, onEdit, onDelete, onError }) {
  const [selected, setSelected] = useState(null)
  return <>
    <div className="certificate-grid">{items.map((item) => <CertificateCard key={`${item.id}-${item.updatedAt || ''}`} item={item} today={today} canManage={canManage} onView={setSelected} onEdit={onEdit} onDelete={onDelete} onError={onError} />)}</div>
    {!items.length && <p className="empty-state">Belum ada sertifikat yang sesuai.</p>}
    {selected && <CertificatePreview item={selected} today={today} onClose={() => setSelected(null)} onError={onError} />}
  </>
}
