"use client"
// One line showing the other-shop check: "Checking other shops 34/120 · 5 found".
import { useEffect, useRef, useState } from "react"
import { lastScan, subscribeScan, type ScanProgress } from "@/lib/scan"
import { useL } from "@/lib/tr"
import Icon from "./Icon"

export default function ScanStatus({ fps, month, year, checked, onFound }: {
  fps: string; month: number; year: number
  checked: boolean         // the last check covered every card now in Baaki
  onFound?: () => void     // new finds, or the check ended
}) {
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
      if (!x.running || x.found - seen.current >= 3) { seen.current = x.found; cb.current?.() }
    })
  }, [fps, month, year])

  const style: React.CSSProperties = { fontSize: "14px", color: "var(--nm-text-muted)", padding: "8px 12px" }
  if (p?.running) {
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0
    return (
      <div className="nm-flat" style={style}>
        <Icon name="search" size={17} /> {L("Checking other shops in the block", "ब्लॉक की दूसरी दुकानें जाँच रहे हैं")}: {p.done}/{p.total || "…"} · {p.found} {L("found", "मिले")}
        <div style={{ height: "6px", background: "var(--nm-line)", borderRadius: "3px", marginTop: "6px", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: "var(--nm-accent)", transition: "width 0.3s" }} />
        </div>
      </div>
    )
  }
  if (p?.error) return <p className="nm-flat" style={style}><Icon name="warn" size={17} /> {L("Other-shop check stopped; press the button to continue.", "दूसरी दुकान की जाँच रुकी; आगे चलाने के लिए बटन दबाएँ।")}</p>
  if (p?.failed) {
    return (
      <p className="nm-stale" style={{ borderRadius: "11px" }}>
        <Icon name="warn" /> {L(`ePoS did not give the list of ${p.failed} shops. Press the button again to check only those.`,
             `${p.failed} दुकानों की सूची ePoS से नहीं आई। सिर्फ उन्हें जाँचने के लिए बटन फिर दबाएं।`)}
      </p>
    )
  }
  if (last && checked) return <p className="nm-flat" style={style}><Icon name="tick" size={17} color="var(--nm-mila-fg)" /> {L("Other shops in the block checked", "ब्लॉक की दूसरी दुकानें जाँची गईं")}: {new Date(last).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
  return null
}
