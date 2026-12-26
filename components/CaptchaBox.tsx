"use client"
// Shows the ePoS captcha picture; the dealer reads it and types the answer.
// The app never tries to read the captcha itself.
import { useCallback, useEffect, useState } from "react"
import { getCaptcha } from "@/lib/api"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import type { Captcha } from "@/lib/types"
import Icon from "./Icon"

export default function CaptchaBox({ fps, submitLabel, onSubmit }: {
  fps: string
  submitLabel: string
  /** Throw to show an error; a new captcha is loaded automatically. */
  onSubmit: (answer: string, salt: string) => Promise<void>
}) {
  const L = useL()
  const [cap, setCap] = useState<Captcha | null>(null)
  const [answer, setAnswer] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")

  const load = useCallback(async () => {
    setCap(null)
    setAnswer("")
    try {
      setCap(await getCaptcha(fps))
    } catch (e) {
      log.warn("captcha", "Captcha could not be loaded", e)
      setErr(L("ePoS did not respond. Try again.", "ePoS से जवाब नहीं आया। फिर कोशिश करें।"))
    }
  }, [fps]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load() }, [load])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!cap || !answer.trim()) return
    setBusy(true)
    setErr("")
    try {
      await onSubmit(answer.trim(), cap.salt)
    } catch (e2) {
      const msg = e2 instanceof Error ? e2.message : String(e2)
      setErr(/captcha/i.test(msg)
        ? L("Wrong captcha. Please type the new one.", "कैप्चा गलत है। नया कैप्चा भरें।")
        : `${L("Could not load", "लोड नहीं हुआ")}: ${msg}`)
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="nm-flat" style={{ padding: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <p style={{ flex: 1, fontSize: "16px", color: "var(--nm-text-muted)" }}>
          {L("ePoS asks for a captcha. Type the letters you see.", "ePoS कैप्चा मांगता है। तस्वीर में दिख रहे अक्षर भरें।")}
        </p>
        <button type="button" onClick={load} className="nm-btn-secondary" style={{ width: "50px", height: "46px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }} aria-label={L("New captcha", "नया कैप्चा")}><Icon name="refresh" size={22} /></button>
      </div>
      {/* ePoS's picture is very wide and thin (250 × 30), so it gets the whole width of the box and only the height it needs. */}
      <div style={{ minHeight: "46px", margin: "0 -6px", background: "#fff", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {cap
          ? <img src={cap.image} alt="captcha" style={{ display: "block", width: "100%", height: "auto", maxHeight: "130px", objectFit: "contain" }} /> // eslint-disable-line @next/next/no-img-element
          : <span style={{ fontSize: "16px", color: "#666" }}>…</span>}
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        <input className="nm-input" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Captcha"
          autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off"
          style={{ flex: 1, minWidth: 0, fontSize: "18px", fontWeight: 700, letterSpacing: answer ? "0.14em" : undefined, padding: "12px 14px", fontFamily: "monospace" }} />
        <button type="submit" disabled={!cap || !answer.trim() || busy} className="nm-btn-primary" style={{ padding: "11px 22px", fontSize: "18px" }}>
          {busy ? "…" : submitLabel}
        </button>
      </div>
      {err && <p style={{ fontSize: "14px", color: "var(--nm-red)" }}>{err}</p>}
    </form>
  )
}
