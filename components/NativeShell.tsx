"use client"
// App-wide behaviour on Android:
//  • the phone's back button closes a popup, else goes to the previous screen, and exits on the home page;
//  • opened fresh, the app starts on the home page (the shop's dashboard); coming back
//    from recent apps, it shows the screen the dealer last used.
import { useEffect, useRef } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Capacitor } from "@capacitor/core"
import { App } from "@capacitor/app"
import { closeTopOverlay } from "@/lib/nav"
import { cameBackFromRecents } from "@/lib/phone"
import { getHomeRoute, getLastRoute, saveLastRoute } from "@/lib/prefs"
import { log } from "@/lib/log"

export default function NativeShell() {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const restored = useRef(false)

  // First screen (once per launch). While the app stays open in recent apps, Android
  // keeps its screen and this does not run; after a swipe out of recent apps it does.
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    if (sessionStorage.getItem("dealerhisab_started")) return
    sessionStorage.setItem("dealerhisab_started", "1")
    if (pathname !== "/" && pathname !== "") return
    const [last, home] = [getLastRoute(), getHomeRoute()]   // read now: the next effect saves the current screen
    void cameBackFromRecents().then(back => {
      const to = back ? last : home
      if (to) router.replace(to)
    })
  }, [pathname, router])

  // Remember the current screen.
  useEffect(() => {
    if (!restored.current) return
    saveLastRoute(pathname, search ? `?${search}` : "")
  }, [pathname, search])

  // Phone back button.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = App.addListener("backButton", ({ canGoBack }) => {
      if (closeTopOverlay()) return
      const path = window.location.pathname
      if (path === "/" || path === "") void App.exitApp()
      else if (canGoBack) window.history.back()
      else if (/^\/dashboard\/?$/.test(path)) void App.exitApp()
      else router.replace(getHomeRoute() ?? "/")
    })
    return () => { sub.then(s => s.remove()).catch(e => log.warn("nav", "Back listener cleanup failed", e)) }
  }, [router])

  return null
}
