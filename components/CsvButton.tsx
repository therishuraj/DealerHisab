"use client"
// Saves the list on the phone and says where the file is.
import { useEffect, useState } from "react"
import { Capacitor } from "@capacitor/core"
import { log } from "@/lib/log"
import { saveCsv } from "@/lib/phone"
import { useL } from "@/lib/tr"
import Icon from "./Icon"

export default function CsvButton({ name, lines, disabled }: { name: string; lines: () => string[]; disabled?: boolean }) {
  const L = useL()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (!msg) return
    const id = setTimeout(() => setMsg(null), 6000)
    return () => clearTimeout(id)
  }, [msg])

  async function save() {
    setMsg(null)
    try {
      const saved = await saveCsv(name, lines().join("\n"))
      if (saved && Capacitor.isNativePlatform()) setMsg({ ok: true, text: L(`Saved in the phone's Download folder: ${saved}`, `फ़ोन के Download फ़ोल्डर में सेव हुआ: ${saved}`) })
    } catch (e) {
      log.error("csv", "Could not save the CSV", e)
      setMsg({ ok: false, text: L("The file could not be saved", "फ़ाइल सेव नहीं हुई") })
    }
  }

  return (
    <>
      <button onClick={save} disabled={disabled} className="nm-btn-secondary" style={{ padding: "0 11px", fontSize: "16px", flexShrink: 0 }}>{L("Download", "डाउनलोड")}</button>
      {msg && (
        <p role="status" style={{ position: "fixed", left: "16px", right: "16px", bottom: "24px", zIndex: 60, padding: "13px 16px", borderRadius: "12px", background: "var(--nm-text)", color: "var(--nm-bg)", fontSize: "16px", fontWeight: 600, overflowWrap: "anywhere", boxShadow: "var(--nm-lift-btn)" }}><Icon name={msg.ok ? "check" : "cross"} /> {msg.text}</p>
      )}
    </>
  )
}
