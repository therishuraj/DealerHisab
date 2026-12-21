"use client"
import { useState } from "react"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"

interface Props {
  month: number
  year: number
  onChange: (month: number, year: number) => void
}

function getYearRange() {
  const cur = new Date().getFullYear()
  return [cur - 1, cur, cur + 1]
}

export default function MonthPicker({ month, year, onChange }: Props) {
  const { lang, t } = useLang()
  const [open, setOpen] = useState(false)
  const months = Array.from({ length: 12 }, (_, i) => i + 1)
  const years = getYearRange()

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          fontSize: "12px",
          background: "rgba(255,255,255,0.12)",
          color: "white",
          border: "none",
          borderRadius: "8px",
          padding: "4px 10px",
          cursor: "pointer",
          outline: "none",
        }}
      >
        {mName(month, lang).slice(0, 3)} {year} ▾
      </button>

      {open && (
        <>
          {/* Backdrop */}
          <div
            onClick={() => setOpen(false)}
            style={{ position: "fixed", inset: 0, zIndex: 48 }}
          />
          <div
            className="nm-raised"
            style={{
              position: "absolute",
              right: 0,
              top: "calc(100% + 6px)",
              zIndex: 49,
              padding: "12px",
              borderRadius: "14px",
              minWidth: "200px",
            }}
          >
            {/* Year row */}
            <p style={{ fontSize: "10px", fontWeight: 700, color: "var(--nm-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>{t.yearLabel}</p>
            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "12px" }}>
              {years.map(y => (
                <button
                  key={y}
                  onClick={() => { onChange(month, y); setOpen(false) }}
                  className={year === y ? "nm-pressed" : "nm-flat"}
                  style={{
                    fontSize: "12px",
                    padding: "4px 10px",
                    border: "none",
                    borderRadius: "7px",
                    cursor: "pointer",
                    color: year === y ? "var(--nm-green)" : "var(--nm-text-muted)",
                    fontWeight: year === y ? 800 : 500,
                    outline: "none",
                    background: "transparent",
                  }}
                >
                  {y}
                </button>
              ))}
            </div>

            {/* Month grid */}
            <p style={{ fontSize: "10px", fontWeight: 700, color: "var(--nm-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>{t.monthLabel}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4px" }}>
              {months.map(m => (
                <button
                  key={m}
                  onClick={() => { onChange(m, year); setOpen(false) }}
                  className={month === m ? "nm-pressed" : "nm-flat"}
                  style={{
                    fontSize: "11px",
                    padding: "5px 2px",
                    border: "none",
                    borderRadius: "7px",
                    cursor: "pointer",
                    color: month === m ? "var(--nm-green)" : "var(--nm-text-muted)",
                    fontWeight: month === m ? 800 : 500,
                    outline: "none",
                    background: "transparent",
                  }}
                >
                  {mName(m, lang).slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
