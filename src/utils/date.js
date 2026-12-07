export function formatDate(value, options = {}) {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date)
}

export function daysUntil(value, now = new Date()) {
  if (!value) return null
  const target = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(target.getTime())) return null
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.ceil((target - startOfToday) / 86400000)
}

export function isOverdue(value, now = new Date()) {
  const remainingDays = daysUntil(value, now)
  return remainingDays !== null && remainingDays < 0
}
