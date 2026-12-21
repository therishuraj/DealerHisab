"use client"
// Call and WhatsApp buttons for ONE person, and a box to add/change their number.
// Nothing here sends anything by itself: it opens the phone's dialer or
// WhatsApp, and the dealer presses call/send.
import { useState } from "react"
import { useLang } from "@/lib/LanguageContext"
import { useL } from "@/lib/tr"
import { baakiMessage, telUrl, waUrl } from "@/lib/contact"
import { removePhone, savePhone } from "@/lib/api"

export function ContactIcons({ phone, rc, name, month, year, shop, onAdd }: {
  phone?: string; rc: string; name?: string; month: number; year: number; shop: string; onAdd: () => void
}) {
  const { lang } = useLang()
  const L = useL()
  const stop = (e: React.MouseEvent) => e.stopPropagation()
  if (!phone) {
    return (
      <button onClick={e => { stop(e); onAdd() }} className="nm-btn-secondary" style={{ padding: "4px 8px", fontSize: "11px", whiteSpace: "nowrap" }}>
        + {L("Number", "नंबर", "Number")}
      </button>
    )
  }
  return (
    <span style={{ display: "inline-flex", gap: "6px" }} onClick={stop}>
      <a href={telUrl(phone)} aria-label={L("Call", "कॉल करें", "Call karein")} title={phone}
        style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#2563eb", color: "white", display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none", fontSize: "14px" }}>📞</a>
      <a href={waUrl(phone, baakiMessage(lang, { name, rc, month, year, shop }))} target="_blank" rel="noreferrer" aria-label="WhatsApp" title={phone}
        style={{ width: "30px", height: "30px", borderRadius: "50%", background: "#25d366", color: "white", display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none", fontSize: "14px" }}>
        <WaIcon />
      </a>
    </span>
  )
}

function WaIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="white" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z"/>
    </svg>
  )
}

/** Add, change or remove a number for one RC. Saved on this phone only. */
export function PhoneEditor({ fps, rc, current, name, onDone }: { fps: string; rc: string; current?: string; name?: string; onDone: (phone: string) => void }) {
  const L = useL()
  const [val, setVal] = useState(current ?? "")
  const [err, setErr] = useState("")
  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      onDone(await savePhone(fps, rc, val, name && name !== "—" ? name : ""))
    } catch {
      setErr(L("Enter a 10-digit mobile number", "10 अंकों का मोबाइल नंबर डालें", "10 ank ka mobile number daalein"))
    }
  }
  return (
    <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <p style={{ fontSize: "12px", color: "var(--nm-text-muted)" }}>
        RC <b style={{ fontFamily: "monospace" }}>{rc}</b> · {L("Saved only on this phone.", "सिर्फ इस फ़ोन में सेव होगा।", "Sirf is phone mein save hoga.")}
      </p>
      <div style={{ display: "flex", gap: "8px" }}>
        <span style={{ alignSelf: "center", fontSize: "14px", color: "var(--nm-text-muted)" }}>+91</span>
        <input className="nm-input" type="tel" inputMode="numeric" maxLength={14} autoFocus value={val}
          onChange={e => setVal(e.target.value.replace(/[^\d ]/g, ""))} placeholder="98XXXXXXXX"
          style={{ flex: 1, minWidth: 0, fontSize: "16px", padding: "9px 12px", fontFamily: "monospace" }} />
        <button type="submit" className="nm-btn-primary" style={{ padding: "9px 14px", fontSize: "13px" }}>{L("Save", "सेव", "Save")}</button>
      </div>
      {current && (
        <button type="button" onClick={async () => { await removePhone(fps, rc); onDone("") }} style={{ alignSelf: "flex-start", background: "none", border: "none", color: "var(--nm-red)", fontSize: "12px", textDecoration: "underline", cursor: "pointer", padding: 0 }}>
          {L("Remove number", "नंबर हटाएं", "Number hatayein")}
        </button>
      )}
      {err && <p style={{ fontSize: "12px", color: "var(--nm-red)" }}>{err}</p>}
    </form>
  )
}
