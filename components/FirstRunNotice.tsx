"use client"
// "This is not a government app": shown once on first launch, and always in Settings → About.
import { useCallback, useEffect, useState } from "react"
import { useL } from "@/lib/tr"
import Icon from "./Icon"
import Sheet from "./Sheet"

const KEY = "dealerhisab_notice_seen"
const SOURCE = "https://epos.bihar.gov.in/"

export function NotGovernment() {
  const L = useL()
  return (
    <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", lineHeight: 1.6 }}>
      <Icon name="warn" size={17} /> {L("Not affiliated with the Government of Bihar", "बिहार सरकार से संबद्ध नहीं")}; {L("data source", "डेटा स्रोत")}:{" "}
      <a href={SOURCE} target="_blank" rel="noreferrer" style={{ display: "inline-block", padding: "11px 0", color: "var(--nm-accent)", fontWeight: 700 }}>{SOURCE}</a>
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
      <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", lineHeight: 1.6, marginTop: "8px" }}>
        {L("This is a private tool for ration dealers. Your data stays on this phone.",
           "यह राशन डीलरों के लिए एक निजी टूल है। आपका डेटा इसी फ़ोन में रहता है।")}
      </p>
      <button onClick={close} className="nm-btn-primary" style={{ width: "100%", padding: "12px", fontSize: "16px", marginTop: "14px" }}>OK</button>
    </Sheet>
  )
}
