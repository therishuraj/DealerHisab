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
  middle?: ReactNode    // date (Mila)
  sub?: ReactNode       // second line under the number: name, or the other shop
  scheme: string
  actions?: ReactNode   // call / WhatsApp
  onClick?: () => void
}

export default function CardList({ headers, rows, empty, withActions }: {
  headers: [string, string, string, string]   // an empty third one leaves out the middle column
  rows: CardListRow[]
  empty: string
  withActions?: boolean
}) {
  const middle = !!headers[2]
  const cols = `26px minmax(max-content, 1fr)${middle ? " auto" : ""} 52px${withActions ? " auto" : ""}`
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <div style={{
        display: "grid", gridTemplateColumns: cols, columnGap: "8px", padding: "0 10px 6px",
        borderBottom: "1px solid var(--nm-line)",
        fontSize: "12px", fontWeight: 700, color: "var(--nm-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em",
      }}>
        <span>{headers[0]}</span>
        <span>{headers[1]}</span>
        {middle && <span style={{ textAlign: "right" }}>{headers[2]}</span>}
        <span style={{ textAlign: "center" }}>{headers[3]}</span>
        {withActions && <span />}
      </div>

      {rows.map(r => (
        <div key={r.key} className="nm-flat" role={r.onClick ? "button" : undefined} tabIndex={r.onClick ? 0 : undefined}
          onClick={r.onClick} onKeyDown={e => { if (r.onClick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); r.onClick() } }}
          style={{ display: "grid", gridTemplateColumns: cols, columnGap: "8px", alignItems: "center", padding: "11px 10px", cursor: r.onClick ? "pointer" : undefined }}>
          <span style={{ fontSize: "13px", color: "var(--nm-text-faint)" }}>{r.n}</span>
          {/* The number is never cut: labels and the second line go below it */}
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontFamily: "monospace", fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", whiteSpace: "nowrap" }}>{r.card}</span>
            {(r.sub || r.badge) && (
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 6px", marginTop: "2px", fontSize: "13px", lineHeight: 1.4, color: "var(--nm-text-muted)", width: 0, minWidth: "100%" }}>
                {r.sub && <span style={{ overflowWrap: "anywhere" }}>{r.sub}</span>}{r.badge}
              </span>
            )}
          </span>
          {middle && <span style={{ fontSize: "14px", color: "var(--nm-text-muted)", whiteSpace: "nowrap", textAlign: "right" }}>{r.middle ?? "—"}</span>}
          <span style={{ textAlign: "center" }}>
            {r.scheme && <span className={r.scheme === "AAY" ? "nm-badge-orange" : "nm-badge-green"}>{r.scheme}</span>}
          </span>
          {withActions && <span style={{ display: "flex", justifyContent: "flex-end" }}>{r.actions}</span>}
        </div>
      ))}

      {rows.length === 0 && (
        <p style={{ textAlign: "center", padding: "28px 0", color: "var(--nm-text-faint)", fontSize: "15px" }}>{empty}</p>
      )}
    </div>
  )
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span style={{ fontSize: "11px", fontWeight: 800, padding: "1px 5px", borderRadius: "8px", flexShrink: 0,
      background: "var(--nm-badge-orange-bg)", color: "var(--nm-badge-orange-fg)" }}>{children}</span>
  )
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2026-12-21 ..." → "21 Dec" (short, so it fits on one line). */
export function shortDate(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d)
  if (!m) return d || "—"
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`
}
