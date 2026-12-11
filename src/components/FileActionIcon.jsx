export default function FileActionIcon({ action }) {
  if (action === 'download') {
    return (
      <svg className="file-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 3v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4" />
      </svg>
    )
  }

  return (
    <svg className="file-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  )
}
