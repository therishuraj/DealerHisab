"use client"
// "This is not a government app": shown once on first launch, and always in Settings → About.
import { useCallback, useEffect, useState } from "react"
import { useL } from "@/lib/tr"
import Sheet from "./Sheet"

const KEY = "dealerhisab_notice_seen"
const SOURCE = "https://epos.bihar.gov.in/"

export function NotGovernment() {
  const L = useL()
  return (
    <p style={{ fontSize: "12px", color: "var(--nm-text-muted)", lineHeight: 1.6 }}>
      ⚠ {L("Not affiliated with the Government of Bihar", "बिहार सरकार से संबद्ध नहीं", "Not affiliated with the Government of Bihar (sarkari app nahi hai)")}; {L("data source", "डेटा स्रोत", "data source")}:{" "}
      <a href={SOURCE} target="_blank" rel="noreferrer" style={{ color: "var(--nm-green)", fontWeight: 700 }}>{SOURCE}</a>
    </p>
  )
}

export default function FirstRunNotice() {
  const L = useL()
  const [show, setShow] = useState(false)
  useEffect(() => setShow(!localStorage.getItem(KEY)), [])
  const close = useCallback(() => { localStorage.setItem(KEY, "1"); setShow(false) }, [])
  if (!show) return null
  return (
    <Sheet title="DealerHisab" onClose={close}>
      <NotGovernment />
      <p style={{ fontSize: "12px", color: "var(--nm-text-muted)", lineHeight: 1.6, marginTop: "8px" }}>
        {L("This is a private tool for ration dealers. Your data stays on this phone.",
           "यह राशन डीलरों के लिए एक निजी टूल है। आपका डेटा इसी फ़ोन में रहता है।",
           "Ye ration dealers ke liye ek private tool hai. Aapka data isi phone mein rehta hai.")}
      </p>
      <button onClick={close} className="nm-btn-primary" style={{ width: "100%", padding: "12px", fontSize: "14px", marginTop: "14px" }}>OK</button>
    </Sheet>
  )
}
