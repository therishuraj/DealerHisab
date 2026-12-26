// The two things the app asks Android itself for (android/.../PhonePlugin.java):
// how it was started, and saving a file in the phone's Download folder.
import { Capacitor, registerPlugin } from "@capacitor/core"

interface PhonePlugin {
  startInfo(): Promise<{ restored: boolean }>
  saveFile(o: { name: string; text: string }): Promise<{ saved: boolean; name: string }>
}
const Phone = registerPlugin<PhonePlugin>("Phone")

/** True when Android brings the app back from recent apps after closing it by itself to free memory. */
export async function cameBackFromRecents(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  try { return (await Phone.startInfo()).restored } catch { return false }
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
