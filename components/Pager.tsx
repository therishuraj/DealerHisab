"use client"
// Page size (50 / 100 / All, remembered in Settings) and page buttons.
import { useEffect, useState } from "react"
import { getPageSize, setPageSize } from "@/lib/prefs"
import { useLang } from "@/lib/LanguageContext"
import { useL } from "@/lib/tr"

export function usePageSize(): [number, (n: number) => void] {
  const [size, setSize] = useState(50)
  useEffect(() => setSize(getPageSize()), [])
  return [size, (n: number) => { setPageSize(n); setSize(n) }]
}

export function SizePicker({ size, onChange }: { size: number; onChange: (n: number) => void }) {
  const L = useL()
  return (
    <select value={size} onChange={e => onChange(Number(e.target.value))} aria-label={L("Rows per page", "प्रति पेज", "Per page")}
      className="nm-btn-secondary" style={{ padding: "9px 8px", fontSize: "12px" }}>
      <option value={50}>50</option>
      <option value={100}>100</option>
      <option value={0}>{L("All", "सभी", "Sab")}</option>
    </select>
  )
}

export function PageButtons({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const { t } = useLang()
  if (size === 0 || total <= size) return null
  const last = Math.ceil(total / size)
  return (
    <div style={{ display: "flex", gap: "8px", marginTop: "12px", justifyContent: "center", alignItems: "center" }}>
      <button onClick={() => onPage(Math.max(1, page - 1))} disabled={page === 1} className="nm-btn-secondary" style={{ padding: "7px 14px", fontSize: "12px", opacity: page === 1 ? 0.4 : 1 }}>{t.prevPage}</button>
      <span style={{ padding: "7px 12px", fontSize: "12px", color: "var(--nm-text-muted)" }}>{page} / {last}</span>
      <button onClick={() => onPage(Math.min(last, page + 1))} disabled={page >= last} className="nm-btn-secondary" style={{ padding: "7px 14px", fontSize: "12px", opacity: page >= last ? 0.4 : 1 }}>{t.nextPage}</button>
    </div>
  )
}
