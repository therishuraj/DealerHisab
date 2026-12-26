// Small settings kept in localStorage on the phone.
import type { BaakiBase } from "./types"

const BASE_KEY = "dealerhisab_baaki_base"
const ROUTE_KEY = "dealerhisab_last_route"
const SHOP_KEY = "dealerhisab_last_shop"

const ls = () => (typeof localStorage === "undefined" ? null : localStorage)

/** Baaki counted against: last 3 months, last 6 months, or the registered (uploaded) list. */
export function getBaakiBase(): BaakiBase {
  const v = ls()?.getItem(BASE_KEY)
  return v === "6" || v === "registered" ? v : "3"
}
export function setBaakiBase(v: BaakiBase) { ls()?.setItem(BASE_KEY, v) }
export const baseMonths = (b: BaakiBase) => (b === "6" ? 6 : 3)

// Last screen (for coming back from recent apps) and last shop (whose dashboard is the home page).
const RESTORABLE = /^\/(dashboard(\/stock)?|settings)\/?$/
export function saveLastRoute(path: string, search: string) {
  if (path === "/" || path === "") { ls()?.removeItem(ROUTE_KEY); return }
  if (!RESTORABLE.test(path)) return
  ls()?.setItem(ROUTE_KEY, path + search)
  const fps = fpsIn(search)
  if (fps) ls()?.setItem(SHOP_KEY, fps)
}
const fpsIn = (search = "") => new URLSearchParams(search).get("fps")
/** After the shop's data is deleted the app opens on the FPS ID page again. */
export function forgetShop() { ls()?.removeItem(ROUTE_KEY); ls()?.removeItem(SHOP_KEY) }
/** Home page when the app is opened fresh: the shop's dashboard, this month. null = no FPS ID entered yet. */
export function getHomeRoute(): string | null {
  const fps = ls()?.getItem(SHOP_KEY) || fpsIn(getLastRoute()?.split("?")[1])
  return fps ? `/dashboard/?fps=${encodeURIComponent(fps)}` : null
}
export function getLastRoute(): string | null {
  // Older versions had a separate Baaki screen; it is now a tab on the dashboard.
  const v = ls()?.getItem(ROUTE_KEY)?.replace(/^\/dashboard\/pending\/?/, "/dashboard/")
  if (!v) return null
  const path = v.split("?")[0]
  return RESTORABLE.test(path) ? v : null
}
