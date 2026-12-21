"use client"
// App-wide behaviour on Android:
//  • the phone's back button closes a popup, else goes to the previous screen, and exits on Home;
//  • the app reopens on the screen the dealer last used.
import { useEffect, useRef } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Capacitor } from "@capacitor/core"
import { App } from "@capacitor/app"
import { closeTopOverlay } from "@/lib/nav"
import { getLastRoute, saveLastRoute } from "@/lib/prefs"
import { log } from "@/lib/log"

export default function NativeShell() {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const restored = useRef(false)

  // Reopen where the dealer left off (once per launch).
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    if (sessionStorage.getItem("dealerhisab_started")) return
    sessionStorage.setItem("dealerhisab_started", "1")
    const last = getLastRoute()
    if (last && (pathname === "/" || pathname === "") && last !== "/") router.replace(last)
  }, [pathname, router])

  // Remember the current screen.
  useEffect(() => {
    if (!restored.current) return
    saveLastRoute(pathname, search ? `?${search}` : "")
  }, [pathname, search])

  // Phone back button.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = App.addListener("backButton", () => {
      if (closeTopOverlay()) return
      const path = window.location.pathname
      if (path === "/" || path === "") void App.exitApp()
      else if (window.history.length > 1) window.history.back()
      else router.replace("/")
    })
    return () => { sub.then(s => s.remove()).catch(e => log.warn("nav", "Back listener cleanup failed", e)) }
  }, [router])

  return null
}
