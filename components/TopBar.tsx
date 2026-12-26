"use client"
// The bar at the top of every screen: back arrow (not on the dashboard, the
// app's main screen), title, extra buttons, Settings.
import Link from "next/link"
import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { goBack } from "@/lib/nav"
import { useL } from "@/lib/tr"
import { settingsUrl } from "@/lib/useFpsId"

export default function TopBar({ title, subtitle, fallback, fps, right, hideSettings }: {
  title: ReactNode
  subtitle?: ReactNode
  fallback?: string   // where the back arrow goes if there is no earlier screen; without it there is no arrow
  fps?: string
  right?: ReactNode
  hideSettings?: boolean
}) {
  const router = useRouter()
  const L = useL()
  return (
    <nav className="nm-nav">
      {fallback && (
        <button onClick={() => goBack(router, fallback)} className="nm-nav-icon" style={{ marginLeft: "-10px" }} aria-label={L("Back", "वापस")}>
          <Icon d="M20 12H5m6-7-7 7 7 7" size={26} />
        </button>
      )}
      <div style={{ flex: 1, minWidth: 0, paddingLeft: fallback ? 0 : "4px" }}>
        <p style={{ fontWeight: 700, fontSize: "17px", color: "white", lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</p>
        {subtitle && <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.85)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{subtitle}</p>}
      </div>
      {right}
      {!hideSettings && (
        <Link href={settingsUrl(fps)} aria-label={L("Settings", "सेटिंग्स")} className="nm-nav-icon" style={{ marginRight: "-6px" }}>
          <Icon d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" size={23} width={1.7} />
        </Link>
      )}
    </nav>
  )
}

export function RefreshButton({ onClick, busy, disabled }: { onClick: () => void; busy: boolean; disabled?: boolean }) {
  const L = useL()
  return (
    <button onClick={onClick} aria-label={L("Refresh from ePoS", "ePoS से ताज़ा करें")} disabled={busy || disabled} className="nm-nav-icon" style={{ opacity: disabled ? 0.5 : 1 }}>
      <span style={{ display: "flex", animation: busy ? "spin 1s linear infinite" : undefined }}>
        <Icon d="M20 5v5h-5M4 19v-5h5M19.2 10A7.6 7.6 0 0 0 6 7.2L4 9.5M4.8 14A7.6 7.6 0 0 0 18 16.8l2-2.3" size={23} />
      </span>
    </button>
  )
}

function Icon({ d, size, width = 2.2 }: { d: string; size: number; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
