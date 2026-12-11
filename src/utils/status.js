export function getStatusVariant(status) {
  const value = String(status || '').toLowerCase()
  if (value.includes('closed') || value.includes('diterima') || value.includes('approved') || value === 'ada' || value === 'aktif') return 'success'
  if (value.includes('ditolak') || value.includes('revisi') || value.includes('overdue') || value.includes('terlambat') || value.includes('kedaluwarsa')) return 'danger'
  if (value.includes('on progress') || value.includes('menunggu verifikasi') || value.includes('pending')) return 'process'
  if (value.includes('open')) return 'warning'
  return 'neutral'
}
