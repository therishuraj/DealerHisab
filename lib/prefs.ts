// Small settings kept in localStorage on the phone.
import type { BaakiBase } from "./types"

const BASE_KEY = "dealerhisab_baaki_base"
const PAGE_KEY = "dealerhisab_page_size"
const ROUTE_KEY = "dealerhisab_last_route"

const ls = () => (typeof localStorage === "undefined" ? null : localStorage)

/** Baaki counted against: last 3 months, last 6 months, or the registered (uploaded) list. */
export function getBaakiBase(): BaakiBase {
  const v = ls()?.getItem(BASE_KEY)
  return v === "6" || v === "registered" ? v : "3"
}
export function setBaakiBase(v: BaakiBase) { ls()?.setItem(BASE_KEY, v) }
export const baseMonths = (b: BaakiBase) => (b === "6" ? 6 : 3)

/** Rows per page in lists: 50, 100, or 0 = all. */
export function getPageSize(): number {
  const v = ls()?.getItem(PAGE_KEY)
  return v === "100" ? 100 : v === "0" ? 0 : 50
}
export function setPageSize(n: number) { ls()?.setItem(PAGE_KEY, String(n)) }

// Last screen, so the app reopens where the dealer left it.
const RESTORABLE = /^\/(dashboard(\/(pending|stock))?|settings)\/?$/
export function saveLastRoute(path: string, search: string) {
  if (path === "/" || path === "") { ls()?.removeItem(ROUTE_KEY); return }
  if (RESTORABLE.test(path)) ls()?.setItem(ROUTE_KEY, path + search)
}
export function getLastRoute(): string | null {
  const v = ls()?.getItem(ROUTE_KEY)
  if (!v) return null
  const path = v.split("?")[0]
  return RESTORABLE.test(path) ? v : null
}
