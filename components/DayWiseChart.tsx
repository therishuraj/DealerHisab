"use client"
// Cards that came on each day, with the number on top of every bar. Many days
// don't fit on a phone, so the chart slides sideways and opens at the newest day.
import { useEffect, useRef, useState } from "react"
import { BarChart, Bar, XAxis, YAxis, LabelList, Tooltip, ResponsiveContainer, Cell } from "recharts"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { barLabel, ChartLabels, tooltipBox } from "./chart"

const PER_DAY = 27   // px at least, enough for a 3-digit number

export default function DayWiseChart({ data, month, year }: { data: { date: string; count: number }[]; month: number; year: number }) {
  const { lang, t } = useLang()
  const L = useL()
  const box = useRef<HTMLDivElement>(null)
  const [slides, setSlides] = useState(false)
  const [perDay, setPerDay] = useState(PER_DAY)
  const days = data.map(d => ({ day: d.date ? new Date(d.date).getDate() : "?", count: d.count }))

  useEffect(() => {
    const el = box.current
    if (!el) return
    // Whole days only: a day cut in half at the edge would show "16" as "6".
    setPerDay(el.clientWidth / Math.max(1, Math.floor(el.clientWidth / PER_DAY)))
    el.scrollLeft = el.scrollWidth
    setSlides(el.scrollWidth > el.clientWidth + 4)
  }, [data, perDay])

  return (
    <div className="nm-raised-sm" style={{ padding: "16px" }}>
      <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)" }}>
        {L("Cards each day", "हर दिन कितने कार्ड आए")} — {mName(month, lang)} {year}
      </h3>
      {slides && <p style={{ fontSize: "13px", color: "var(--nm-text-faint)", marginTop: "2px" }}>{L("Slide right to see earlier days", "पहले के दिन देखने के लिए दाईं ओर खिसकाएं")}</p>}
      {days.length === 0 ? (
        <div style={{ height: "160px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--nm-text-faint)", fontSize: "15px" }}>
          {t.noDataMonth}
        </div>
      ) : (
        <div style={{ display: "flex", marginTop: "10px" }}>
          <ChartLabels below={L("Date", "तारीख")} />
          <div ref={box} style={{ flex: 1, minWidth: 0, overflowX: "auto" }}>
            <div style={{ minWidth: `${days.length * perDay}px`, height: "190px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={days} margin={{ top: 22, right: 0, bottom: 0, left: 0 }}>
                  <XAxis dataKey="day" interval={0} height={24} tick={{ fontSize: 13, fill: "var(--nm-text-muted)" }} axisLine={{ stroke: "var(--nm-line)" }} tickLine={false} />
                  <YAxis hide domain={[0, "dataMax"]} />
                  <Tooltip cursor={{ fill: "var(--nm-tab-bg)" }} formatter={(v: number) => [v, t.cardsLabel]} labelFormatter={l => `${l} ${mName(month, lang)}`} {...tooltipBox} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
                    {days.map((_, i) => <Cell key={i} fill={i === days.length - 1 ? "var(--nm-bar-now)" : "var(--nm-bar)"} />)}
                    <LabelList dataKey="count" position="top" {...barLabel} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
