"use client"
// The part of the Mila / Baaki box that scrolls. The tabs and the search above
// it stay where they are. ↑ goes back to the first card.
import { useRef, useState, type ReactNode } from "react"
import { useL } from "@/lib/tr"

export default function ListScroll({ label, children }: { label: string; children: ReactNode }) {
  const L = useL()
  const ref = useRef<HTMLDivElement>(null)
  const [far, setFar] = useState(false)
  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div ref={ref} className="nm-listscroll" role="region" aria-label={label} tabIndex={0} onScroll={e => setFar(e.currentTarget.scrollTop > 600)}>
        {children}
      </div>
      {far && (
        <button onClick={() => ref.current?.scrollTo({ top: 0 })} aria-label={L("To the first card", "सबसे ऊपर जाएं")} className="nm-tab-active"
          style={{ position: "absolute", right: "10px", bottom: "10px", width: "46px", height: "46px", borderRadius: "50%", border: "none", fontSize: "22px", cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.35)" }}>↑</button>
      )}
    </div>
  )
}
