"use client"
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"

interface TrendEntry { month: number; year: number; distributed: number; total_cards: number; pct: number }
interface Props { trends: TrendEntry[] }

export default function TrendChart({ trends }: Props) {
  const { lang, t } = useLang()

  const data = trends.map(tr => ({
    label: `${mName(tr.month, lang).slice(0, 3)} '${String(tr.year).slice(2)}`,
    distributed: tr.distributed,
    total: tr.total_cards,
    pct: tr.pct,
  }))

  return (
    <div className="nm-raised-sm" style={{ padding: "16px", borderRadius: "14px" }}>
      <h3 style={{ fontSize: "12px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "14px" }}>
        {t.trendTitle}
      </h3>
      {data.length === 0 ? (
        <div style={{ height: "160px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--nm-text-faint)", fontSize: "13px" }}>
          {t.noTrendData}
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#d5dae0" />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#718096" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: "#718096" }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{
                borderRadius: "10px", fontSize: "12px",
                background: "var(--nm-bg)",
                boxShadow: "4px 4px 8px var(--nm-shadow-dark), -4px -4px 8px var(--nm-shadow-light)",
                border: "none",
              }}
            />
            <Line
              type="monotone"
              dataKey="distributed"
              stroke="#4a7c59"
              strokeWidth={2.5}
              dot={{ fill: "#4a7c59", r: 4, strokeWidth: 0 }}
              name={t.vitrit}
            />
            <Line
              type="monotone"
              dataKey="total"
              stroke="#a0aec0"
              strokeWidth={1.5}
              strokeDasharray="4 2"
              dot={false}
              name={t.total}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
