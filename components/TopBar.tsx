"use client"
// The green bar at the top of every screen: back, title, extra buttons, ⚙ Settings.
import Link from "next/link"
import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { goBack } from "@/lib/nav"
import { settingsUrl } from "@/lib/useFpsId"

export default function TopBar({ title, subtitle, fallback = "/", fps, right, hideSettings }: {
  title: ReactNode
  subtitle?: ReactNode
  fallback?: string
  fps?: string
  right?: ReactNode
  hideSettings?: boolean
}) {
  const router = useRouter()
  return (
    <nav className="nm-nav">
      <button onClick={() => goBack(router, fallback)} className="nm-nav-back" aria-label="Back">←</button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontWeight: 700, fontSize: "15px", color: "white", lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</p>
        {subtitle && <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.65)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{subtitle}</p>}
      </div>
      {right}
      {!hideSettings && (
        <Link href={settingsUrl(fps)} aria-label="Settings" title="Settings"
          style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", textDecoration: "none", color: "white", flexShrink: 0, marginLeft: "6px" }}>⚙</Link>
      )}
    </nav>
  )
}

export function BarButton({ onClick, label, children, disabled }: { onClick: () => void; label: string; children: ReactNode; disabled?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} disabled={disabled}
      style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(255,255,255,0.15)", border: "none", color: "white", fontSize: "15px", cursor: "pointer", flexShrink: 0, marginLeft: "6px", opacity: disabled ? 0.5 : 1 }}>
      {children}
    </button>
  )
}
