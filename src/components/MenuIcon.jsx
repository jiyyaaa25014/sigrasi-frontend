const iconPaths = {
  dashboard: <><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2" /><rect x="14" y="3.5" width="6.5" height="4" rx="1.2" /><rect x="14" y="10.5" width="6.5" height="10" rx="1.2" /><rect x="3.5" y="13" width="6.5" height="7.5" rx="1.2" /></>,
  findings: <><path d="M7 3.5h8l4 4v13H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" /><path d="M15 3.5v4h4M9 12h6M9 16h6" /></>,
  followups: <><path d="M20 7v5h-5" /><path d="M19 12a7 7 0 1 1-2.05-4.95L20 10" /></>,
  verification: <><rect x="4" y="4" width="16" height="16" rx="2.5" /><path d="m8 12 2.5 2.5L16.5 9" /></>,
  archives: <><path d="M3.5 7.5h6l2 2h9v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" /><path d="M3.5 7.5v-2a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v2" /></>,
  certificates: <><circle cx="12" cy="9" r="6.5" /><path d="m8 14-1 7 5-2.5 5 2.5-1-7M12 5.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3Z" /></>,
  reports: <><path d="M4 20V11M10 20V5M16 20v-8M22 20H2" /></>,
  notifications: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
  profile: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20v-1.5a7 7 0 0 1 14 0V20" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7" /></>,
  activities: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8" /></>,
  standards: <><path d="m12 3 8.5 5v8L12 21l-8.5-5V8Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></>,
  departments: <><path d="M3.5 20.5h17M5.5 20V8l6.5-4 6.5 4v12M9 10v2M15 10v2M9 15v2M15 15v2M11 20v-4h2v4" /></>,
}

export default function MenuIcon({ name }) {
  return (
    <svg className="menu-line-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {iconPaths[name] || iconPaths.dashboard}
    </svg>
  )
}
