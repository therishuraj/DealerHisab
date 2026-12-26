"use client"
// Cards that came in the last 3 months and in the month on screen, as a line.
import { LineChart, Line, XAxis, YAxis, CartesianGrid, LabelList, Tooltip, ResponsiveContainer } from "recharts"
import { useLang } from "@/lib/LanguageContext"
import { mName, mShort } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import type { TrendPoint } from "@/lib/types"
import { barLabel, ChartLabels, tooltipBox } from "./chart"

export default function TrendChart({ trends }: { trends: TrendPoint[] }) {
  const { lang, t } = useLang()
  const L = useL()
  const now = new Date()
  const last = trends[trends.length - 1]
  const running = last && last.month === now.getMonth() + 1 && last.year === now.getFullYear()
  const data = trends.map(p => ({ label: mShort(p.month, lang), count: p.distributed }))
  const missing = data.filter(d => d.count === null).map(d => d.label).join(", ")
  const axis = { stroke: "var(--nm-text-faint)", strokeWidth: 1.5 }
  const note: React.CSSProperties = { fontSize: "14px", color: "var(--nm-text-faint)", marginTop: "2px" }

  return (
    <div className="nm-raised-sm" style={{ padding: "16px" }}>
      <h3 style={{ fontSize: "18px", fontWeight: 700, color: "var(--nm-text)" }}>
        {L("Cards each month", "हर महीने कितने कार्ड आए")}
      </h3>
      {running && <p style={note}>{L(`${mName(last.month, lang)} is still running`, `${mName(last.month, lang)} अभी चल रहा है`)}</p>}
      {missing && <p style={note}>{L(`ePoS did not give: ${missing}`, `ePoS से नहीं मिला: ${missing}`)}</p>}
      {data.length === 0 ? (
        <div style={{ height: "160px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--nm-text-faint)", fontSize: "16px" }}>
          {t.loading}
        </div>
      ) : (
        <div style={{ display: "flex", marginTop: "10px" }}>
          <ChartLabels below={L("Month", "महीना")} />
          <div style={{ flex: 1, minWidth: 0, height: "190px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 24, right: 0, bottom: 0, left: 0 }}>
                {/* lines across, and one down from each month's point to its name */}
                <CartesianGrid stroke="var(--nm-text-faint)" strokeOpacity={0.4} />
                <XAxis dataKey="label" interval={0} height={24} padding={{ left: 26, right: 26 }} tick={{ fontSize: 14, fontWeight: 600, fill: "var(--nm-text-muted)" }} axisLine={axis} tickLine={false} />
                {/* no numbers on the side (each point has its own), but the lines across need its steps */}
                <YAxis width={2} tick={() => <g />} tickLine={false} axisLine={axis} />
                <Tooltip formatter={(v: number) => [v, t.cardsLabel]} {...tooltipBox} />
                <Line dataKey="count" type="monotone" stroke="var(--nm-accent)" strokeWidth={3} dot={{ r: 5, fill: "var(--nm-accent)", strokeWidth: 0 }} isAnimationActive={false}>
                  {/* the light edge keeps the number readable where the line passes behind it */}
                  <LabelList dataKey="count" position="top" offset={11} {...barLabel} fontSize={16} stroke="var(--nm-box)" strokeWidth={4} paintOrder="stroke" />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  )
}
