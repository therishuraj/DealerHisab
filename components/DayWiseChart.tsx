"use client"
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"

interface DayEntry { date: string; count: number }
interface Props { data: DayEntry[]; month: number; year: number }

export default function DayWiseChart({ data, month, year }: Props) {
  const { lang, t } = useLang()

  const formatted = data.map(d => ({
    day: d.date ? new Date(d.date).getDate() : "?",
    count: d.count,
    date: d.date,
  }))

  return (
    <div className="nm-raised-sm" style={{ padding: "16px", borderRadius: "14px" }}>
      <h3 style={{ fontSize: "12px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "14px" }}>
        {t.dayWiseTitle} {mName(month, lang)} {year}
      </h3>
      {formatted.length === 0 ? (
        <div style={{ height: "160px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--nm-text-faint)", fontSize: "13px" }}>
          {t.noDataMonth}
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={formatted} margin={{ top: 0, right: 4, bottom: 0, left: -20 }}>
            <XAxis
              dataKey="day"
              tick={{ fontSize: 10, fill: "#718096" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "#718096" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(v: number) => [v, t.cardsLabel]}
              labelFormatter={(l) => `${l} ${mName(month, lang)}`}
              contentStyle={{
                borderRadius: "10px", fontSize: "12px",
                background: "var(--nm-bg)",
                boxShadow: "4px 4px 8px var(--nm-shadow-dark), -4px -4px 8px var(--nm-shadow-light)",
                border: "none",
              }}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {formatted.map((_, i) => (
                <Cell key={i} fill="#4a7c59" opacity={0.65 + (i % 4) * 0.08} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
