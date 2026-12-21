"use client"
import { useEffect, useState } from "react"
import { isNative } from "@/lib/portal"

/** In a normal browser the real portal can't be reached, so the app shows made-up demo data. */
export default function DemoBanner() {
  const [show, setShow] = useState(false)
  useEffect(() => setShow(!isNative()), [])
  if (!show) return null
  return (
    <div style={{ background: "#f59e0b", color: "#1f2937", fontSize: "11px", fontWeight: 700, textAlign: "center", padding: "4px 8px" }}>
      Demo mode: browser preview with made-up data. Install the Android app for real portal data.
    </div>
  )
}
