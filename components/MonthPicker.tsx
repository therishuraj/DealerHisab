"use client"
import { useState } from "react"
import { useLang } from "@/lib/LanguageContext"
import { mShort } from "@/lib/i18n"
import Icon from "./Icon"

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
          fontSize: "14px",
          fontWeight: 600,
          background: "rgba(255,255,255,0.14)",
          color: "white",
          borderRadius: "10px",
          padding: "0 9px",
          minHeight: "44px",
          whiteSpace: "nowrap",
        }}
      >
        {mShort(month, lang)} {year} <Icon name="down" size={15} width={2.6} />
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
              padding: "14px",
              width: "280px",
            }}
          >
            {/* Year row */}
            <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text-faint)", marginBottom: "6px" }}>{t.yearLabel}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px", marginBottom: "14px" }}>
              {years.map(y => (
                <button
                  key={y}
                  onClick={() => { onChange(month, y); setOpen(false) }}
                  className={year === y ? "nm-pressed" : "nm-flat"}
                  aria-pressed={year === y}
                  style={{ minHeight: "44px", fontSize: "16px", color: year === y ? "var(--nm-accent)" : "var(--nm-text)", fontWeight: year === y ? 800 : 500 }}
                >
                  {y}
                </button>
              ))}
            </div>

            {/* Month grid */}
            <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text-faint)", marginBottom: "6px" }}>{t.monthLabel}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px" }}>
              {months.map(m => (
                <button
                  key={m}
                  onClick={() => { onChange(m, year); setOpen(false) }}
                  className={month === m ? "nm-pressed" : "nm-flat"}
                  aria-pressed={month === m}
                  style={{ minHeight: "44px", fontSize: "16px", color: month === m ? "var(--nm-accent)" : "var(--nm-text)", fontWeight: month === m ? 800 : 500 }}
                >
                  {mShort(m, lang)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
