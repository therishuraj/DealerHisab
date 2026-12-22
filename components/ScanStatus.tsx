"use client"
// One line showing the other-shop check: "Checking other shops 34/120 · 5 found".
import { useEffect, useRef, useState } from "react"
import { lastScan, subscribeScan, type ScanProgress } from "@/lib/scan"
import { useL } from "@/lib/tr"

export default function ScanStatus({ fps, month, year, onFound }: { fps: string; month: number; year: number; onFound?: () => void }) {
  const L = useL()
  const [p, setP] = useState<ScanProgress | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const seen = useRef(0)
  const cb = useRef(onFound)
  cb.current = onFound

  useEffect(() => {
    lastScan(fps, month, year).then(s => setLast(s?.finished_at ?? null)).catch(() => {})
    seen.current = 0
    return subscribeScan(x => {
      if (x.fps !== fps || x.month !== month || x.year !== year) return
      setP(x)
      if (x.finished_at) setLast(x.finished_at)
      // refresh the lists every few finds, and at the end
      if (x.found !== seen.current && (x.found - seen.current >= 3 || !x.running)) { seen.current = x.found; cb.current?.() }
      else if (!x.running && x.found) cb.current?.()
    })
  }, [fps, month, year])

  const style: React.CSSProperties = { fontSize: "11px", color: "var(--nm-text-muted)", padding: "6px 10px", borderRadius: "8px", background: "var(--nm-bg)" }
  if (p?.running) {
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0
    return (
      <div className="nm-flat" style={style}>
        🔍 {L("Checking other shops in the block", "ब्लॉक की दूसरी दुकानें जाँच रहे हैं", "Block ki dusri dukaan check ho rahi hain")}: {p.done}/{p.total || "…"} · {p.found} {L("found", "मिले", "mile")}
        <div style={{ height: "4px", background: "var(--nm-shadow-dark)", borderRadius: "2px", marginTop: "5px", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: "var(--nm-green)", transition: "width 0.3s" }} />
        </div>
      </div>
    )
  }
  if (p?.error) return <p style={style}>⚠ {L("Other-shop check stopped; press the button to continue.", "दूसरी दुकान की जाँच रुकी; आगे चलाने के लिए बटन दबाएँ।", "Dusri dukaan ki check ruki; aage chalane ke liye button dabayein.")}</p>
  if (last) return <p style={style}>✓ {L("Other shops in the block checked", "ब्लॉक की दूसरी दुकानें जाँची गईं", "Block ki dusri dukaan check ho gayi")}: {new Date(last).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
  return null
}
