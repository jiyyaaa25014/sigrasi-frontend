export default function StatCard({ label, value }) {
  return <article className="stat-card"><div className="stat-label">{label}</div><div className="stat-number">{value}</div></article>
}
