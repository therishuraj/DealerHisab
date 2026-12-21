"use client"
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts"
import { useLang } from "@/lib/LanguageContext"
import type { SchemeSplit } from "@/lib/types"

interface Props {
  scheme: SchemeSplit | null
}

const COLORS = ["#4a7c59", "#e8942a"]

export default function SchemePieChart({ scheme }: Props) {
  const { t } = useLang()

  if (!scheme) return (
    <div className="nm-raised-sm" style={{ padding: "16px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--nm-text-faint)", fontSize: "13px" }}>
      {t.loading}
    </div>
  )

  const data = [
    { name: "PHH", value: scheme.PHH.cards, wheat: scheme.PHH.wheat, rice: scheme.PHH.rice },
    { name: "AAY", value: scheme.AAY.cards, wheat: scheme.AAY.wheat, rice: scheme.AAY.rice },
  ].filter(d => d.value > 0)

  return (
    <div className="nm-raised-sm" style={{ padding: "16px", borderRadius: "14px" }}>
      <h3 style={{ fontSize: "12px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "10px" }}>
        {t.schemeSplit}
      </h3>
      <ResponsiveContainer width="100%" height={150}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={38}
            outerRadius={60}
            dataKey="value"
            paddingAngle={3}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(v: number, name: string) => [`${v} cards`, name]}
            contentStyle={{
              borderRadius: "10px", fontSize: "12px",
              background: "var(--nm-bg)",
              boxShadow: "4px 4px 8px var(--nm-shadow-dark), -4px -4px 8px var(--nm-shadow-light)",
              border: "none",
            }}
          />
          <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: "11px", color: "var(--nm-text-muted)" }} />
        </PieChart>
      </ResponsiveContainer>
      <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "6px" }}>
        {data.map((d, i) => (
          <div key={d.name} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--nm-text-muted)" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS[i], display: "inline-block" }} />
              {d.name}
            </span>
            <span style={{ fontWeight: 700, color: "var(--nm-text)" }}>{d.value} · 🌾 {d.wheat} · 🍚 {d.rice} kg</span>
          </div>
        ))}
      </div>
    </div>
  )
}
