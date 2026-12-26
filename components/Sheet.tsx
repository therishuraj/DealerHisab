"use client"
// A bottom popup. The phone's back button (and the ✕ or a tap outside) closes it.
import { useEffect, type ReactNode } from "react"
import { pushBackHandler } from "@/lib/nav"

export default function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  useEffect(() => pushBackHandler(onClose), [onClose])
  return (
    <div role="dialog" aria-modal="true" onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={e => e.stopPropagation()} className="nm-surface"
        style={{ width: "100%", maxWidth: "560px", maxHeight: "88vh", overflowY: "auto", borderRadius: "18px 18px 0 0", padding: "14px 16px 22px", boxShadow: "0 -6px 24px rgba(0,0,0,0.25)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
          <div style={{ flex: 1, fontWeight: 800, fontSize: "17px", color: "var(--nm-text)" }}>{title}</div>
          <button onClick={onClose} aria-label="Close" className="nm-btn-secondary" style={{ padding: "4px 10px", fontSize: "16px" }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
