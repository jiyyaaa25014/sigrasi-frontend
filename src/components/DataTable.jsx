import StatusBadge from './StatusBadge.jsx'
import { formatDate } from '../utils/date.js'

const labels = {
  date: 'Waktu', user: 'Pengguna', action: 'Aksi', object: 'Objek', detail: 'Deskripsi',
  number: 'No. Temuan', title: 'Temuan / Nama', standard: 'Standar', department: 'Unit Kerja',
  auditDate: 'Tanggal Audit', dueDate: 'Deadline', status: 'Status', name: 'Nama',
  username: 'Username', email: 'Email', role: 'Role', active: 'Status Akses',
  code: 'Kode', head: 'Kepala / PIC', document: 'Dokumen', uploadedAt: 'Tanggal unggah',
  uploader: 'Pengunggah', note: 'Catatan', availability: 'Ketersediaan', pic: 'PIC',
}

export default function DataTable({ rows, columns, onEdit }) {
  return (
    <section className="panel">
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr>{columns.map((column) => <th key={column}>{labels[column] || column}</th>)}{onEdit && <th>Aksi</th>}</tr></thead>
          <tbody>{rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => <td key={column}>{column === 'fileName' && row.fileUrl ? <a href={row.fileUrl} download>{row.fileName}</a> : ['date', 'uploadedAt', 'auditDate', 'dueDate'].includes(column) && row[column] ? formatDate(row[column]) : column === 'status' || column === 'active' || column === 'availability' || column === 'role'
                ? <StatusBadge>{column === 'active' ? (row[column] ? 'Aktif' : 'Nonaktif') : column === 'role' ? String(row[column] || '').toUpperCase() : row[column]}</StatusBadge>
                : row[column] || '—'}</td>)}
              {onEdit && <td><button className="button-secondary" onClick={() => onEdit(row)}>Ubah</button></td>}
            </tr>
          ))}</tbody>
        </table>
        {!rows.length && <div className="empty-state">Belum ada data.</div>}
      </div>
    </section>
  )
}
