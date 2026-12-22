"use client"
import { useSearchParams } from "next/navigation"
import { cleanFpsId } from "./logic"

/** Shop ID from the URL (?fps=...). Pages use query strings so the app can be a static export for Android. */
export function useFpsId(): string {
  return cleanFpsId(useSearchParams().get("fps") ?? "")
}

/** Month from the URL (?m=12&y=2026), this month if missing or invalid. */
export function useMonthParam(): [number, number] {
  const sp = useSearchParams()
  const now = new Date()
  const m = Number(sp.get("m")), y = Number(sp.get("y"))
  if (Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(y) && y >= 2015 && y <= 2100) return [m, y]
  return [now.getMonth() + 1, now.getFullYear()]
}

export function dashboardUrl(fps: string, sub = "", month?: number, year?: number) {
  const q = new URLSearchParams({ fps })
  if (month && year) { q.set("m", String(month)); q.set("y", String(year)) }
  return `/dashboard${sub ? "/" + sub : ""}/?${q.toString()}`
}

export const settingsUrl = (fps?: string) => (fps ? `/settings/?fps=${encodeURIComponent(fps)}` : "/settings/")
