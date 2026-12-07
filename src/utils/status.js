export function getStatusVariant(status) {
  const value = String(status || '').toLowerCase()
  if (value.includes('closed') || value.includes('diterima') || value === 'ada' || value === 'aktif') return 'success'
  if (value.includes('open') || value.includes('overdue') || value.includes('ditolak') || value.includes('kedaluwarsa')) return 'danger'
  return 'warning'
}
