"use client"
// Shows the ePoS captcha picture; the dealer reads it and types the answer.
// The app never tries to read the captcha itself.
import { useCallback, useEffect, useState } from "react"
import { getCaptcha } from "@/lib/api"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import type { Captcha } from "@/lib/types"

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
      setErr(L("ePoS did not respond. Try again.", "ePoS से जवाब नहीं आया। फिर कोशिश करें।", "ePoS se jawab nahi aaya. Phir try karein."))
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
        ? L("Wrong captcha. Please type the new one.", "कैप्चा गलत है। नया कैप्चा भरें।", "Captcha galat hai. Naya captcha bharein.")
        : `${L("Could not load", "लोड नहीं हुआ", "Load nahi hua")}: ${msg}`)
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="nm-flat" style={{ padding: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
      <p style={{ fontSize: "11px", color: "var(--nm-text-muted)" }}>
        {L("ePoS asks for a captcha. Type the letters you see.", "ePoS कैप्चा मांगता है। तस्वीर में दिख रहे अक्षर भरें।", "ePoS captcha maangta hai. Tasveer mein dikh rahe akshar bharein.")}
      </p>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <div style={{ width: "160px", height: "50px", background: "#fff", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
          {cap
            ? <img src={cap.image} alt="captcha" style={{ maxWidth: "100%", maxHeight: "100%" }} /> // eslint-disable-line @next/next/no-img-element
            : <span style={{ fontSize: "11px", color: "#888" }}>…</span>}
        </div>
        <button type="button" onClick={load} className="nm-btn-secondary" style={{ padding: "8px 10px", fontSize: "13px" }} aria-label="New captcha">🔄</button>
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        <input className="nm-input" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Captcha"
          autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off"
          style={{ flex: 1, minWidth: 0, fontSize: "16px", padding: "9px 12px", fontFamily: "monospace" }} />
        <button type="submit" disabled={!cap || !answer.trim() || busy} className="nm-btn-primary" style={{ padding: "9px 14px", fontSize: "13px", opacity: !cap || !answer.trim() || busy ? 0.6 : 1 }}>
          {busy ? "…" : submitLabel}
        </button>
      </div>
      {err && <p style={{ fontSize: "12px", color: "var(--nm-red)" }}>{err}</p>}
    </form>
  )
}
