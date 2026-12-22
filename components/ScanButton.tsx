"use client"
// Starts the other-shop check. It never starts by itself: the dealer presses this.
import { useEffect, useState } from "react"
import { isPaid } from "@/lib/plan"
import { startScan, subscribeScan } from "@/lib/scan"
import { useL } from "@/lib/tr"

export default function ScanButton({ fps, month, year, disabled }: { fps: string; month: number; year: number; disabled?: boolean }) {
  const L = useL()
  const [running, setRunning] = useState(false)

  useEffect(() => {
    setRunning(false)
    return subscribeScan(p => {
      if (p.fps === fps && p.month === month && p.year === year) setRunning(p.running)
    })
  }, [fps, month, year])

  if (!isPaid()) return null
  return (
    <div style={{ marginBottom: "12px" }}>
      <button onClick={() => { void startScan(fps, month, year) }} disabled={disabled || running} className="nm-btn-primary"
        style={{ width: "100%", padding: "11px", fontSize: "13px", opacity: disabled || running ? 0.6 : 1 }}>
        🔍 {L("Check other shops", "दूसरी दुकान चेक करें", "Dusri dukaan check karein")}
      </button>
      <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", marginTop: "6px", lineHeight: 1.5 }}>
        {L("Reads the ration lists of other shops in your block from ePoS. Saves only matches on this phone: RC, shop, date, kg.",
           "ePoS से आपके ब्लॉक की दूसरी दुकानों की राशन सूची पढ़ता है। इस फ़ोन में सिर्फ़ मिले हुए कार्ड सेव होते हैं: RC, दुकान, तारीख, किलो।",
           "ePoS se aapke block ki dusri dukaanon ki ration list padhta hai. Is phone mein sirf mile hue card save hote hain: RC, dukaan, tarikh, kg.")}
      </p>
    </div>
  )
}
