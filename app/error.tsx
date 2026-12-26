"use client"
// Review item #20: if a screen crashes, show this instead of a blank app.
import { useEffect } from "react"
import Icon from "@/components/Icon"
import { log } from "@/lib/log"

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { log.error("ui", "Screen crashed", error) }, [error])
  return (
    <div className="nm-surface min-h-screen" style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div className="nm-raised" style={{ maxWidth: "360px", padding: "24px", textAlign: "center" }}>
        <p style={{ marginBottom: "8px" }}><Icon name="warn" size={36} color="var(--nm-red)" /></p>
        <p style={{ fontWeight: 800, fontSize: "18px", color: "var(--nm-text)", marginBottom: "6px" }}>Kuch galat ho gaya / Something went wrong</p>
        <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", marginBottom: "16px", wordBreak: "break-word" }}>{error.message}</p>
        <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
          <button onClick={reset} className="nm-btn-primary" style={{ padding: "10px 16px" }}>Try again</button>
          <button onClick={() => { window.location.href = "/" }} className="nm-btn-secondary" style={{ padding: "10px 16px" }}>Home</button>
        </div>
      </div>
    </div>
  )
}
