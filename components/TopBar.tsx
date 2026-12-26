"use client"
// The bar at the top of every screen: back arrow (not on the dashboard, the
// app's main screen), title, extra buttons, Settings.
import Link from "next/link"
import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { goBack } from "@/lib/nav"
import { useL } from "@/lib/tr"
import { settingsUrl } from "@/lib/useFpsId"
import Icon from "./Icon"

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
          <Icon name="back" size={26} width={2.2} />
        </button>
      )}
      <div style={{ flex: 1, minWidth: 0, paddingLeft: fallback ? 0 : "4px" }}>
        <p style={{ fontWeight: 700, fontSize: "16px", color: "white", lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</p>
        {subtitle && <p style={{ fontSize: "14px", color: "rgba(255,255,255,0.85)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{subtitle}</p>}
      </div>
      {right}
      {!hideSettings && (
        <Link href={settingsUrl(fps)} aria-label={L("Settings", "सेटिंग्स")} className="nm-nav-icon" style={{ marginRight: "-6px" }}>
          <Icon name="gear" size={24} width={1.7} />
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
        <Icon name="refresh" size={23} width={2.2} />
      </span>
    </button>
  )
}

