import sourceSeed from './sourceSeed.json'

export const storageKey = 'sigrasi-react-data-v3'
export const today = new Date().toISOString().slice(0, 10)

export const initialData = {
  ...sourceSeed,
  users: sourceSeed.users,
  activities: sourceSeed.activities.map((activity) => ({ ...activity, date: activity.date || today })),
}

export const menuGroups = [
  { title: 'Menu', items: [['dashboard', 'Dashboard', '▦'], ['findings', 'Temuan Audit', '▤'], ['followups', 'Tindak Lanjut', '↻'], ['verification', 'Verifikasi Dokumen', '✓'], ['archives', 'Arsip Dokumen ISO', '▣']] },
  { title: 'Dokumen', items: [['certificates', 'Sertifikat ISO', '◉'], ['reports', 'Laporan dan Rekap', '⌁']] },
  { title: 'Lainnya', items: [['notifications', 'Notifikasi', '♧'], ['activities', 'Riwayat Aktivitas', '◷'], ['users', 'Pengguna', '♙'], ['standards', 'Standar ISO', '◈'], ['departments', 'Unit Kerja', '⌂']] },
]

export const pageTitles = {
  dashboard: 'Dashboard', findings: 'Temuan Audit', followups: 'Tindak Lanjut Hasil Temuan', verification: 'Verifikasi Dokumen',
  archives: 'Arsip Dokumen ISO', certificates: 'Sertifikat ISO', reports: 'Laporan dan Rekap', notifications: 'Notifikasi',
  activities: 'Riwayat Aktivitas', users: 'Pengguna', standards: 'Standar ISO', departments: 'Unit Kerja',
  'finding-detail': 'Detail Temuan', 'followup-preview': 'Pratinjau Tindak Lanjut', 'archive-folder': 'Folder Arsip ISO',
  'archive-standard': 'Folder Klausul ISO', 'archive-clause': 'Dokumen Klausul ISO',
  'certificate-detail': 'Detail Sertifikat',
}

export function readSavedData() {
  const backendCollections = ['findings', 'followups', 'archives', 'certificates', 'notifications', 'activities', 'users', 'standards', 'departments']
  try {
    const saved = localStorage.getItem(storageKey)
    return {
      ...initialData,
      ...(saved ? JSON.parse(saved) : {}),
      ...Object.fromEntries(backendCollections.map((collection) => [collection, []])),
    }
  } catch {
    return { ...initialData, ...Object.fromEntries(backendCollections.map((collection) => [collection, []])) }
  }
}
