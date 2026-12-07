import { getStatusVariant } from '../utils/status.js'

export default function StatusBadge({ children }) {
  return <span className={`status-badge local-badge ${getStatusVariant(children)}`}>{children || '—'}</span>
}
