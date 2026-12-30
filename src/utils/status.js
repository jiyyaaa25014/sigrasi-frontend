export function getStatusVariant(status) {
  const value = String(status || '').toLowerCase()
  if (value === 'berlaku') return 'success'
  if (value === 'tidak berlaku') return 'neutral'
  if (value.includes('open') || value.includes('diterima') || value.includes('approved') || value === 'ada' || value === 'aktif') return 'success'
  if (value.includes('closed') || value.includes('ditolak') || value.includes('revisi') || value.includes('overdue') || value.includes('terlambat') || value.includes('kedaluwarsa')) return 'danger'
  if (value.includes('on progress') || value.includes('menunggu verifikasi') || value.includes('pending')) return 'process'
  return 'neutral'
}
