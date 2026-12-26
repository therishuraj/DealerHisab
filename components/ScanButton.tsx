"use client"
// "Remove cards taken at other shops": looks for the Baaki cards in the other
// shops' lists and moves the ones found to the second tab. It never starts by
// itself: the dealer presses this.
import { useEffect, useState } from "react"
import { isPaid } from "@/lib/plan"
import { startScan, subscribeScan } from "@/lib/scan"
import { useL } from "@/lib/tr"
import Icon from "./Icon"

export default function ScanButton({ fps, month, year, again }: { fps: string; month: number; year: number; again?: boolean }) {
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
    <div>
      <button onClick={() => { void startScan(fps, month, year) }} disabled={running} className={again ? "nm-btn-secondary" : "nm-btn-primary"}
        style={{ width: "100%", padding: "13px 10px", fontSize: "16px" }}>
        <Icon name="shop" /> {again ? L("Check other shops again", "दूसरी दुकानें फिर से जाँचें") : L("Remove cards taken at other shops", "दूसरी दुकान से लिया हटाएं")}
      </button>
      {!again && !running && (
        <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", marginTop: "6px", lineHeight: 1.5 }}>
          {L("Looks for these cards in the ePoS lists of the other shops in your block. Cards found move to the second tab. Only matches are saved on this phone.",
             "आपके ब्लॉक की दूसरी दुकानों की ePoS सूची में ये कार्ड खोजता है। मिले हुए कार्ड दूसरे टैब में चले जाते हैं। इस फ़ोन में सिर्फ मिले हुए कार्ड सेव होते हैं।")}
        </p>
      )}
    </div>
  )
}
