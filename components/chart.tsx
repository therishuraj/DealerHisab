// Look shared by the dashboard's charts.
import { useL } from "@/lib/tr"

export const barLabel = { fontSize: 14, fontWeight: 700, fill: "var(--nm-text)" }
export const tooltipBox = {
  contentStyle: { borderRadius: "10px", fontSize: "14px", background: "var(--nm-box)", color: "var(--nm-text)", border: "1px solid var(--nm-line)" },
  itemStyle: { color: "var(--nm-text)" },
}

/** Says once, at the start of a 190px chart, what its numbers are: cards above the line, `below` (date, month) under it. */
export function ChartLabels({ below }: { below: string }) {
  const L = useL()
  const row: React.CSSProperties = { height: "24px", lineHeight: "24px", fontSize: "14px", fontWeight: 700, whiteSpace: "nowrap" }
  return (
    <div style={{ flexShrink: 0, height: "190px", paddingRight: "10px", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <span style={{ ...row, color: "var(--nm-text)" }}>{L("Cards", "कार्ड")}</span>
      <span style={{ ...row, color: "var(--nm-text-muted)" }}>{below}</span>
    </div>
  )
}
