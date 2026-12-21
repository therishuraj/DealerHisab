"use client"
// One aligned list used for both Mila and Baaki cards. A CSS grid keeps the
// header and every row on the same columns, at full width, on any phone.
// Tap a row to open that card.
import type { ReactNode } from "react"

export interface CardListRow {
  key: string
  n: number
  card: string
  badge?: ReactNode     // e.g. "2×" or "Adhura"
  middle?: ReactNode    // date (Mila) or name (Baaki)
  scheme: string
  actions?: ReactNode   // call / WhatsApp
  onClick?: () => void
}

export default function CardList({ headers, rows, empty, withActions }: {
  headers: [string, string, string, string]
  rows: CardListRow[]
  empty: string
  withActions?: boolean
}) {
  const cols = `26px minmax(0, 1fr) auto 44px${withActions ? " auto" : ""}`
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <div style={{
        display: "grid", gridTemplateColumns: cols, columnGap: "8px", padding: "0 10px 6px",
        borderBottom: "1px solid var(--nm-shadow-dark)",
        fontSize: "10px", fontWeight: 700, color: "var(--nm-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em",
      }}>
        <span>{headers[0]}</span>
        <span>{headers[1]}</span>
        <span style={{ textAlign: "right" }}>{headers[2]}</span>
        <span style={{ textAlign: "center" }}>{headers[3]}</span>
        {withActions && <span />}
      </div>

      {rows.map(r => (
        <div key={r.key} className="nm-flat" role={r.onClick ? "button" : undefined} tabIndex={r.onClick ? 0 : undefined}
          onClick={r.onClick} onKeyDown={e => { if (r.onClick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); r.onClick() } }}
          style={{ display: "grid", gridTemplateColumns: cols, columnGap: "8px", alignItems: "center", padding: "9px 10px", cursor: r.onClick ? "pointer" : undefined }}>
          <span style={{ fontSize: "11px", color: "var(--nm-text-faint)" }}>{r.n}</span>
          <span style={{ display: "flex", alignItems: "center", gap: "5px", minWidth: 0 }}>
            <span style={{ fontFamily: "monospace", fontSize: "13px", fontWeight: 700, color: "var(--nm-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.card}</span>
            {r.badge}
          </span>
          <span style={{ fontSize: "12px", color: "var(--nm-text-muted)", whiteSpace: "nowrap", textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "110px" }}>{r.middle ?? "—"}</span>
          <span style={{ textAlign: "center" }}>
            <span className={r.scheme === "AAY" ? "nm-badge-orange" : "nm-badge-green"}>{r.scheme || "—"}</span>
          </span>
          {withActions && <span style={{ display: "flex", justifyContent: "flex-end" }}>{r.actions}</span>}
        </div>
      ))}

      {rows.length === 0 && (
        <p style={{ textAlign: "center", padding: "28px 0", color: "var(--nm-text-faint)", fontSize: "13px" }}>{empty}</p>
      )}
    </div>
  )
}

export function Badge({ children, tone = "blue" }: { children: ReactNode; tone?: "blue" | "orange" }) {
  return (
    <span style={{ fontSize: "9px", fontWeight: 800, padding: "1px 5px", borderRadius: "8px", flexShrink: 0,
      background: tone === "blue" ? "#dbeafe" : "#fde8cc", color: tone === "blue" ? "#1e40af" : "#9c4221" }}>{children}</span>
  )
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2026-12-21 ..." → "21 Dec" (short, so it fits on one line). */
export function shortDate(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d)
  if (!m) return d || "—"
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`
}
