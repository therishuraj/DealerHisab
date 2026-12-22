// Talks to the Bihar ePoS portal from the dealer's own phone.
//
// Review item #4: requests identify honestly as this app (no fake browser,
// Origin or Referer headers) and are rate-limited: at most 2 at a time,
// started 300 ms apart, dropping to 1 at a time if ePoS is slow.
import { Capacitor, CapacitorHttp } from "@capacitor/core"
import { makeDemoPortal } from "./demo"
import { log } from "./log"
import { isDemoFps } from "./logic"

export const PORTAL_BASE = "https://epos.bihar.gov.in/Epos_Spring"
export const APP_USER_AGENT = "DealerHisab/0.2 (Android app for FPS dealers)"
const MIN_GAP_MS = 300
const TIMEOUT_MS = 30_000

export interface RequestOpts {
  /** Background work (the other-shop check) waits behind what the dealer is looking at. */
  background?: boolean
}

export interface Portal {
  post(path: string, body: Record<string, unknown>, opts?: RequestOpts): Promise<unknown>
  get(path: string, params: Record<string, string>, opts?: RequestOpts): Promise<unknown>
}

export class PortalError extends Error {
  constructor(message: string, public status?: number) { super(message) }
}

/** True inside the Android app; false in a normal browser (demo data is used there). */
export const isNative = () => Capacitor.isNativePlatform()

// ── At most 2 requests at a time, started at least 300 ms apart ──────────────
// If ePoS answers slowly or with errors, drop to 1 at a time for a minute.
// What the dealer is looking at goes before background work.

const MAX_PARALLEL = 2
const SLOW_MS = 8_000
const BACKOFF_MS = 60_000

interface Job { run: () => Promise<unknown>; resolve: (v: unknown) => void; reject: (e: unknown) => void; background: boolean }
const jobs: Job[] = []
let active = 0
let lastStart = 0
let slowUntil = 0
let timer: ReturnType<typeof setTimeout> | null = null

const limit = () => (Date.now() < slowUntil ? 1 : MAX_PARALLEL)

function pump() {
  while (active < limit() && jobs.length) {
    const wait = lastStart + MIN_GAP_MS - Date.now()
    if (wait > 0) {
      if (!timer) timer = setTimeout(() => { timer = null; pump() }, wait)
      return
    }
    const i = jobs.findIndex(j => !j.background)
    const job = jobs.splice(i >= 0 ? i : 0, 1)[0]
    active++
    lastStart = Date.now()
    const started = lastStart
    job.run()
      .then(v => {
        if (Date.now() - started > SLOW_MS) slowDown("slow reply")
        job.resolve(v)
      }, e => { slowDown("error"); job.reject(e) })
      .finally(() => { active--; pump() })
  }
}

function slowDown(why: string) {
  if (Date.now() >= slowUntil) log.warn("portal", `ePoS ${why}: 1 request at a time for a minute`)
  slowUntil = Date.now() + BACKOFF_MS
}

function throttled<T>(fn: () => Promise<T>, background = false): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    jobs.push({ run: fn, resolve: resolve as (v: unknown) => void, reject, background })
    pump()
  })
}

const HEADERS = {
  "User-Agent": APP_USER_AGENT,
  Accept: "application/json",
  "Content-Type": "application/json",
}

const nativePortal: Portal = {
  post: (path, body, opts) => throttled(async () => {
    const r = await CapacitorHttp.post({
      url: PORTAL_BASE + path, headers: HEADERS, data: body,
      connectTimeout: TIMEOUT_MS, readTimeout: TIMEOUT_MS,
    })
    if (r.status >= 400) throw new PortalError(`Portal ${r.status} on ${path}`, r.status)
    return r.data
  }, opts?.background),
  get: (path, params, opts) => throttled(async () => {
    const r = await CapacitorHttp.get({
      url: PORTAL_BASE + path, headers: HEADERS, params,
      connectTimeout: TIMEOUT_MS, readTimeout: TIMEOUT_MS,
    })
    if (r.status >= 400) throw new PortalError(`Portal ${r.status} on ${path}`, r.status)
    return r.data
  }, opts?.background),
}

let override: Portal | null = null
/** For tests. */
export function setPortalForTests(p: Portal | null) { override = p }

/** `fps` picks the demo portal for the DEMO shop, and matters in the browser preview. */
export function portal(fps = ""): Portal {
  if (override) return override
  if (isDemoFps(fps)) return makeDemoPortal(fps)
  if (isNative()) return nativePortal
  log.info("portal", "Browser preview: using demo data instead of the real portal")
  return makeDemoPortal(fps)
}
