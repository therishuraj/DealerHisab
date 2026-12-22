"use client"
import { useEffect, useState } from "react"
import { isDemoFps } from "@/lib/logic"
import { isNative } from "@/lib/portal"
import { useFpsId } from "@/lib/useFpsId"

/** Shown whenever the data on screen is made up: the DEMO shop, or any shop in a normal browser. */
export default function DemoBanner() {
  const demoShop = isDemoFps(useFpsId())
  const [browser, setBrowser] = useState(false)
  useEffect(() => setBrowser(!isNative()), [])
  if (!demoShop && !browser) return null
  return (
    <div style={{ background: "#f59e0b", color: "#1f2937", fontSize: "11px", fontWeight: 700, textAlign: "center", padding: "4px 8px" }}>
      {demoShop
        ? "Demo mode: made-up shop and cards, not real ePoS data."
        : "Demo mode: browser preview with made-up data. Install the Android app for real portal data."}
    </div>
  )
}
