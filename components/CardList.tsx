"use client"
// One aligned list used for both Mila and Baaki cards: the number on the left,
// date, scheme and buttons in fixed places on the right. The old card numbers
// have up to 24 digits; where there is no room beside one, those go below it.
// Tap a row to open that card.
import type { CSSProperties, ReactNode } from "react"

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
  const line: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 6px" }
  const first: CSSProperties = { width: "26px", flexShrink: 0 }
  const right: CSSProperties = { display: "flex", alignItems: "center", gap: "6px", marginLeft: "auto" }
  const scheme: CSSProperties = { width: "48px", textAlign: "center" }
  const actions: CSSProperties = { width: "92px", display: "flex", justifyContent: "flex-end" }   // the call and WhatsApp buttons side by side
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div className="nm-row" style={{
        ...line, padding: "0 2px 6px",
        fontSize: "14px", fontWeight: 700, color: "var(--nm-text-faint)", whiteSpace: "nowrap",
      }}>
        <span style={first}>{headers[0]}</span>
        <span>{headers[1]}</span>
        <span style={right}>
          {middle && <span>{headers[2]}</span>}
          <span style={scheme}>{headers[3]}</span>
          {withActions && <span style={actions} />}
        </span>
      </div>

      {rows.map(r => (
        <div key={r.key} className="nm-row" role={r.onClick ? "button" : undefined} tabIndex={r.onClick ? 0 : undefined}
          onClick={r.onClick} onKeyDown={e => { if (r.onClick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); r.onClick() } }}
          style={{ ...line, padding: withActions ? "7px 2px" : "13px 2px", cursor: r.onClick ? "pointer" : undefined }}>
          <span style={{ ...first, fontSize: "14px", color: "var(--nm-text-faint)" }}>{r.n}</span>
          {/* The number is never cut: labels and the second line go below it */}
          <span style={{ flex: "1 0 auto" }}>
            <span style={{ display: "block", fontFamily: "monospace", fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", whiteSpace: "nowrap" }}>{r.card}</span>
            {(r.sub || r.badge) && (
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 6px", marginTop: "2px", fontSize: "14px", lineHeight: 1.4, color: "var(--nm-text-muted)", width: 0, minWidth: "100%" }}>
                {r.sub && <span style={{ overflowWrap: "anywhere" }}>{r.sub}</span>}{r.badge}
              </span>
            )}
          </span>
          <span style={right}>
            {middle && <span style={{ fontSize: "14px", color: "var(--nm-text-muted)", whiteSpace: "nowrap" }}>{r.middle ?? "—"}</span>}
            <span style={scheme}>
              {r.scheme && <span className={r.scheme === "AAY" ? "nm-badge-orange" : "nm-badge-green"}>{r.scheme}</span>}
            </span>
            {withActions && <span style={actions}>{r.actions}</span>}
          </span>
        </div>
      ))}

      {rows.length === 0 && (
        <p style={{ textAlign: "center", padding: "28px 0", color: "var(--nm-text-faint)", fontSize: "16px" }}>{empty}</p>
      )}
    </div>
  )
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span style={{ fontSize: "14px", fontWeight: 800, padding: "1px 5px", borderRadius: "8px", flexShrink: 0,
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
