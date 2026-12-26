// What the app asks Android itself for (android/.../PhonePlugin.java): how it was
// started, saving a file in the Download folder, and the colours of the phone's own
// strips at the top (clock, battery) and bottom.
import { Capacitor, registerPlugin } from "@capacitor/core"
import { log } from "./log"

interface PhonePlugin {
  startInfo(): Promise<{ restored: boolean }>
  saveFile(o: { name: string; text: string }): Promise<{ saved: boolean; name: string }>
  setStrips(o: { top: string; page: string; night: boolean }): Promise<void>
}
const Phone = registerPlugin<PhonePlugin>("Phone")

/** True when Android brings the app back from recent apps after closing it by itself to free memory. */
export async function cameBackFromRecents(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  try { return (await Phone.startInfo()).restored } catch { return false }
}

/** The phone's strip at the top gets the colour of our top bar, the one at the bottom the colour of the page. */
export function colourPhoneStrips(night: boolean) {
  if (!Capacitor.isNativePlatform()) return
  const css = getComputedStyle(document.documentElement)
  const colour = (name: string) => css.getPropertyValue(name).trim()
  Phone.setStrips({ top: colour("--nm-top"), page: colour("--nm-bg"), night }).catch(e => log.warn("phone", "Strip colours not set", e))
}

/** Save a CSV. In the app: the file's name in Download, or null if the dealer cancelled. In a browser: a normal download. */
export async function saveCsv(name: string, text: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    const r = await Phone.saveFile({ name, text })
    return r.saved ? r.name : null
  }
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }))
  a.download = name
  a.click()
  return name
}
