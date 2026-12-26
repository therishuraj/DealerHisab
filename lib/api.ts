// The app's data layer. There is no server: data comes from the ePoS portal
// (requested by the dealer's own phone) and is saved on the phone, so each
// dealer's data stays on their own device.
import {
  chooseRows, daysBack, extractDistCode, findFpsRow, firstDay, groupByCard, hasBalance, lastDay, mergeMaster,
  normalizePhone, parseBlocks, parseCaptcha, parseFpsList, parseMasterCsv, parseRc, parseRcDetails, parseShopCounts,
  parseStockRegister, parseSummary, pct, hasNewNumbers, pendingFromHistoryAndList, pendingFromMaster, sameNumbering, prevMonth, splitBaaki, txnCount,
  uniqueCards, usableList, validMonth,
} from "./logic"
import { log } from "./log"
import { isNative, portal, type RequestOpts } from "./portal"
import { baseMonths, getBaakiBase } from "./prefs"
import type { RcFile } from "./rcfile"
import { store } from "./store"
import type {
  Captcha, DayWise, Dealer, Freshness, MasterRow, MasterStatus, MergeResult, MonthSummary, PendingItem,
  PendingList, RcDetails, SchemeSplit, Stats, Stock, StockInput, StockRegister, Trends, TxRow, UniqueCards,
} from "./types"

export { isNative }

/** ePoS could not be reached and nothing is saved for that month. */
export class PortalDownError extends Error {
  constructor(public month: number, public year: number) { super(`ePoS unreachable and no saved data for ${month}/${year}`) }
}

// ── Run each job once at a time (review item #14) ────────────────────────────
// If two screens ask for the same shop/month together, they share one portal
// request instead of firing two.
const inflight = new Map<string, Promise<unknown>>()
function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const running = inflight.get(key)
  if (running) return running as Promise<T>
  const p = fn().finally(() => inflight.delete(key))
  inflight.set(key, p)
  return p
}

// Months already fetched since the app was opened: reused until the dealer
// taps Refresh, so moving between screens doesn't hit the portal again.
const session = new Map<string, Freshness>()
/** For tests. */
export function _resetSession() { session.clear(); inflight.clear(); listDates.clear() }

function checkMonth(month: number, year: number) {
  if (!validMonth(month, year)) throw new Error(`Invalid month ${month}/${year}`)
}

const isCurrentMonth = (m: number, y: number, now = new Date()) => m === now.getMonth() + 1 && y === now.getFullYear()
const isFutureMonth = (m: number, y: number, now = new Date()) => y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth() + 1)

/** The date the portal is asked about: today for this month (as the ePoS site does), else the month's last day. */
export function askDate(m: number, y: number) {
  if (!isCurrentMonth(m, y)) return lastDay(m, y)
  const d = new Date()
  return `${y}-${String(m).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

// ── ePoS's own lists can be some days old ────────────────────────────────────
// Transactions are always up to date, but the block and shop lists are made
// later. For a date that isn't ready ePoS answers "no data", or a list where
// every shop has 0 (seen 25 Dec 2026: ready only up to 23 Dec). So ask for the
// newest date, then step back a day at a time until there is data.
const DAYS_BACK = 7
const listDates = new Map<string, string>()   // shop list → the date that worked, for this app session

/** The shops of a block with their counts for the month, from the newest date ePoS has. */
export async function fetchShopList(fps: string, month: number, year: number, block: { dist_code: string; afso_code: string }, opts?: RequestOpts & { fresh?: boolean }): Promise<{ data: unknown; date: string }> {
  const newest = askDate(month, year)
  const key = `${newest}|${block.dist_code}|${block.afso_code}`
  if (opts?.fresh) listDates.delete(key)
  const ask = (date: string) => portal(fps).post("/api/DetailedTrans/fps",
    { date, month, year, distCode: block.dist_code, afsoCode: block.afso_code }, opts?.background ? { background: true } : undefined)
  const known = listDates.get(key)
  if (known) return { data: await ask(known), date: known }

  let first: unknown
  for (const date of daysBack(newest, DAYS_BACK, true)) {
    const data = await ask(date)
    if (parseShopCounts(data).some(s => s.avail_trans > 0)) {
      listDates.set(key, date)
      return { data, date }
    }
    first ??= data
  }
  // No shop has given ration yet this month.
  listDates.set(key, newest)
  return { data: first, date: newest }
}

// ── Shop lookup ───────────────────────────────────────────────────────────────

/** Find a shop on the portal and save it on the phone. Returns null if not found. */
export function discoverDealer(fps: string): Promise<Dealer | null> {
  return once(`discover|${fps}`, async () => {
    const saved = await store.getDealer(fps)
    if (saved) return saved

    const dist = extractDistCode(fps)
    if (!dist) return null

    const p = portal(fps)
    const now = new Date()
    const today = askDate(now.getMonth() + 1, now.getFullYear())

    // The newest date for which ePoS has the block list (early in a month that can be last month).
    let date = today, blocks: ReturnType<typeof parseBlocks> = []
    for (const d of daysBack(today, DAYS_BACK, false)) {
      blocks = parseBlocks(await p.post("/api/DetailedTrans/office",
        { date: d, month: Number(d.slice(5, 7)), year: Number(d.slice(0, 4)), distCode: dist }))
      if (blocks.length) { date = d; break }
    }
    const month = Number(date.slice(5, 7)), year = Number(date.slice(0, 4))

    // Two blocks at a time; stops as soon as the shop is found.
    let found: Dealer | null = null
    let next = 0
    const worker = async () => {
      while (!found && next < blocks.length) {
        const b = blocks[next++]
        let data: unknown
        try {
          data = await p.post("/api/DetailedTrans/fps", { date, month, year, distCode: dist, afsoCode: b.afso_code })
        } catch (e) {
          log.warn("discover", `Block ${b.afso_code} could not be read`, e)
          continue
        }
        const hit = parseFpsList(data, dist, b.afso_code).find(d => d.fps_id === fps)
        if (!hit || found) continue

        const summary = parseSummary(findFpsRow(data, fps))
        if (summary) {
          await store.putSummary(fps, month, year, { ...summary, as_of: date })
          session.set(`sum|${fps}|${year}|${month}`, { status: "fresh", fetched_at: new Date().toISOString() })
        }
        found = {
          fps_id: fps, state: "bihar",
          dist_code: dist, dist_name: hit.dist_name,
          afso_code: b.afso_code, afso_name: hit.afso_name || b.afso_name,
          del_name: hit.del_name,
          total_cards: hit.total_cards,
          fetched_at: new Date().toISOString(),
        }
      }
    }
    await Promise.all([worker(), worker()])
    if (found) await store.putDealer(found)
    return found
  })
}

export async function fetchDealer(fps: string): Promise<Dealer> {
  const d = (await store.getDealer(fps)) ?? (await discoverDealer(fps))
  if (!d) throw new Error(`FPS ID '${fps}' not found. Check that it is a valid Bihar FPS ID.`)
  return d
}

// ── Month data ────────────────────────────────────────────────────────────────

/**
 * "view": the month on screen — fetched once per app session, then reused.
 * "history": an older month used for Baaki or trends — the saved copy is used if there is one.
 * "force": the Refresh button.
 */
export type LoadMode = "view" | "history" | "force"

export interface MonthData { rows: TxRow[]; freshness: Freshness }

/**
 * A month's collections. If ePoS fails, the saved copy is returned and marked
 * "saved"; if nothing is saved either, PortalDownError is thrown.
 */
export function loadMonth(fps: string, month: number, year: number, mode: LoadMode = "view"): Promise<MonthData> {
  checkMonth(month, year)
  const key = `tx|${fps}|${year}|${month}`
  return once(`${key}|${mode === "force" ? "f" : ""}`, async () => {
    const existing = await store.getTx(fps, month, year)
    if (mode !== "force" && existing) {
      const s = session.get(key)
      if (s) return { rows: existing.rows, freshness: s }
      if (mode === "history" && !isCurrentMonth(month, year)) return { rows: existing.rows, freshness: { status: "fresh", fetched_at: existing.fetched_at } }
    }
    if (isFutureMonth(month, year)) return { rows: [], freshness: { status: "fresh", fetched_at: null } }

    let fetched: TxRow[]
    try {
      const dealer = await fetchDealer(fps)
      fetched = groupByCard(parseRc(await portal(fps).post("/api/DetailedTrans/Rc", {
        date: askDate(month, year), distCode: dealer.dist_code, afsoCode: dealer.afso_code, fpsId: fps,
      })), month, year)
    } catch (e) {
      if (existing) {
        log.warn("refresh", `ePoS unreachable for ${fps} ${month}/${year}; showing saved data`, e)
        const f: Freshness = { status: "saved", fetched_at: existing.fetched_at }
        session.set(key, f)
        return { rows: existing.rows, freshness: f }
      }
      log.error("refresh", `Could not load ${fps} ${month}/${year}`, e)
      throw new PortalDownError(month, year)
    }

    const { rows, keptOld } = chooseRows(existing?.rows ?? null, fetched)
    if (keptOld && existing) {
      log.warn("refresh", `ePoS returned 0 rows for ${fps} ${month}/${year}; kept ${rows.length} saved cards`)
      const f: Freshness = { status: "saved", fetched_at: existing.fetched_at }
      session.set(key, f)
      return { rows, freshness: f }
    }
    const now = new Date().toISOString()
    await store.putTx(fps, month, year, rows, now)
    const f: Freshness = { status: "fresh", fetched_at: now }
    session.set(key, f)
    return { rows, freshness: f }
  })
}

export const ensureTx = async (fps: string, month: number, year: number, mode: LoadMode = "view") =>
  (await loadMonth(fps, month, year, mode)).rows

/** The portal's own numbers for the shop and month (registered cards, Mila, portability). */
export function loadSummary(fps: string, month: number, year: number, mode: LoadMode = "view"): Promise<MonthSummary | null> {
  const key = `sum|${fps}|${year}|${month}`
  return once(`${key}|${mode === "force" ? "f" : ""}`, async () => {
    const saved = await store.getSummary(fps, month, year)
    if (mode !== "force" && saved && (session.has(key) || (mode === "history" && !isCurrentMonth(month, year)))) return saved
    if (mode !== "force" && !saved && session.has(key)) return null
    if (isFutureMonth(month, year)) return null
    try {
      const d = await fetchDealer(fps)
      const { data, date } = await fetchShopList(fps, month, year, d, { fresh: mode === "force" })
      const row = parseSummary(findFpsRow(data, fps))
      const s = row && { ...row, as_of: date }
      session.set(key, { status: "fresh", fetched_at: new Date().toISOString() })
      // Zeros after real numbers mean ePoS's list is not ready: keep the saved numbers.
      if (!s || (saved && saved.avail_trans > 0 && s.avail_trans === 0)) return saved ?? null
      await store.putSummary(fps, month, year, s)
      if (isCurrentMonth(month, year) && s.total_cards && s.total_cards !== d.total_cards) {
        await store.putDealer({ ...d, total_cards: s.total_cards })
      }
      return s
    } catch (e) {
      log.warn("summary", `Shop numbers for ${fps} ${month}/${year} not available`, e)
      session.set(key, { status: "saved", fetched_at: saved?.fetched_at ?? null })
      return saved ?? null
    }
  })
}

/**
 * Show a month's saved copy at once: every screen then reads that copy, marked
 * "updating", until refreshMonth() has brought the new one. False when nothing
 * is saved, or when the month was already fetched since the app was opened.
 */
export async function openSavedMonth(fps: string, month: number, year: number): Promise<boolean> {
  checkMonth(month, year)
  const [tx, sum] = [`tx|${fps}|${year}|${month}`, `sum|${fps}|${year}|${month}`]
  const saved = session.has(tx) ? undefined : await store.getTx(fps, month, year)
  if (saved && !session.has(tx)) {
    const f: Freshness = { status: "updating", fetched_at: saved.fetched_at }
    session.set(tx, f)
    if (!session.has(sum)) session.set(sum, f)
  }
  return session.get(tx)?.status === "updating"
}

/** The Refresh button: fetch the month again. Returns the number of Mila cards. */
export async function refreshMonth(fps: string, month: number, year: number): Promise<number> {
  const d = await loadMonth(fps, month, year, "force")
  await loadSummary(fps, month, year, "force")
  return d.rows.length
}

// ── Screens ───────────────────────────────────────────────────────────────────

/**
 * Dashboard numbers. With `quick`, the Baaki numbers (which need older months)
 * are left out (null) so the screen can show Mila straight away.
 */
export async function fetchStats(fps: string, month: number, year: number, quick = false): Promise<Stats> {
  const dealer = await fetchDealer(fps)
  const { rows, freshness } = await loadMonth(fps, month, year)
  const summary = await loadSummary(fps, month, year)
  const registered = summary?.total_cards || dealer.total_cards || 0
  const own = summary ? Math.max(0, summary.avail_cards - summary.avail_port_cards) : null
  const baaki = quick ? null : await computePending(fps, month, year)
  return {
    fps_id: fps, month, year,
    registered,
    mila_cards: rows.length,
    mila_txns: txnCount(rows),
    repeat_cards: rows.filter(r => r.txns.length > 1).length,
    distribution_pct: pct(rows.length, registered),
    portal: summary,
    own_collected: own,
    baaki_registered: own === null ? null : Math.max(0, registered - own),
    base: baaki?.source ?? getBaakiBase(),
    list_available: baaki?.list_available ?? true,
    old_numbers: baaki?.old_numbers ?? 0,
    list_used: baaki?.list_used ?? 0,
    base_total: baaki?.base_total ?? null,
    baaki: baaki?.pending.length ?? null,
    elsewhere: baaki?.elsewhere.length ?? null,
    checked: baaki?.checked ?? false,
    freshness,
  }
}

/** Every Mila card of the month, newest first. Lists page and search on the screen, so search covers all cards. */
export async function fetchDistributed(fps: string, month: number, year: number): Promise<TxRow[]> {
  const rows = await ensureTx(fps, month, year)
  return [...rows].sort((a, b) => b.collection_date.localeCompare(a.collection_date))
}

/** Cards that came on each day. A card with two receipts on one day counts once that day. */
export async function fetchDayWise(fps: string, month: number, year: number): Promise<DayWise> {
  const counts = new Map<string, number>()
  for (const r of await ensureTx(fps, month, year)) {
    for (const date of new Set(r.txns.map(t => t.date))) counts.set(date, (counts.get(date) ?? 0) + 1)
  }
  return {
    fps_id: fps, month, year,
    data: [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })),
  }
}

/** Mila per month for the trend chart, ending at the given month. Older months use saved copies. */
export async function fetchTrends(fps: string, months = 4, endMonth?: number, endYear?: number): Promise<Trends> {
  const n = Math.min(12, Math.max(1, Math.floor(months) || 4))
  const now = new Date()
  const end: [number, number] = [endMonth ?? now.getMonth() + 1, endYear ?? now.getFullYear()]
  const list: [number, number][] = [end, ...monthsBefore(end[0], end[1], n - 1)]
  const out = await Promise.all(list.map(async ([m, y], i) => {
    let distributed: number | null = null
    try {
      distributed = (await ensureTx(fps, m, y, i === 0 ? "view" : "history")).length
    } catch (e) {
      log.warn("trends", `Skipping ${m}/${y}`, e)
    }
    return { month: m, year: y, distributed }
  }))
  return { fps_id: fps, trends: out.reverse() }
}

/**
 * Different cards that came in the n months before the given one. A month that
 * ePoS did not give is left out, and so are months with the old card numbers
 * when newer ones have the new numbers (the same card would count twice).
 */
export async function fetchUniqueCards(fps: string, month: number, year: number, n: number): Promise<UniqueCards> {
  const list = monthsBefore(month, year, n)
  const rows = await Promise.all(list.map(([m, y]) =>
    ensureTx(fps, m, y, "history").catch(e => { log.warn("unique", `Month ${m}/${y} not available`, e); return [] as TxRow[] })))
  const { cards, used } = uniqueCards(rows.map(r => r.map(x => x.card_number)))
  return { cards, months: list.filter((_, i) => used[i]).map(([m, y]) => ({ month: m, year: y })).reverse() }
}

/** Mila cards of the month whose saved RC details still show ration left. */
export async function fetchPartial(fps: string, month: number, year: number): Promise<Set<string>> {
  return new Set((await store.listRc(fps)).filter(d => d.month === month && d.year === year && hasBalance(d)).map(d => d.rc_number))
}

export async function fetchSchemeSplit(fps: string, month: number, year: number): Promise<SchemeSplit> {
  const rows = await ensureTx(fps, month, year)
  const part = (s: string) => {
    const r = rows.filter(x => x.scheme === s)
    return { cards: r.length, wheat: round(r.reduce((a, x) => a + x.wheat, 0)), rice: round(r.reduce((a, x) => a + x.rice, 0)) }
  }
  return { fps_id: fps, month, year, PHH: part("PHH"), AAY: part("AAY") }
}

const round = (n: number) => Math.round(n * 100) / 100

/** The n months before the given one, most recent first. */
function monthsBefore(month: number, year: number, n: number): [number, number][] {
  const out: [number, number][] = []
  let [m, y] = [month, year]
  for (let i = 0; i < n; i++) { [m, y] = prevMonth(m, y); out.push([m, y]) }
  return out
}

/** Wheat and rice handed out in each of the n months before the given one (saved copies first). */
export async function fetchIssuedHistory(fps: string, month: number, year: number, n = 3) {
  const out: { month: number; year: number; wheat: number; rice: number; cards: number }[] = []
  let [m, y] = [month, year]
  for (let i = 0; i < n; i++) {
    ;[m, y] = prevMonth(m, y)
    try {
      const rows = await ensureTx(fps, m, y, "history")
      out.push({ month: m, year: y, cards: rows.length, wheat: round(rows.reduce((a, r) => a + r.wheat, 0)), rice: round(rows.reduce((a, r) => a + r.rice, 0)) })
    } catch (e) {
      log.warn("stock", `Month ${m}/${y} not available`, e)
    }
  }
  return out
}

/**
 * The one Baaki calculation, used by the dashboard and the Baaki list.
 * Settings choose the base: unique RCs of the last 3 or 6 months (plus the RC
 * list the dealer uploaded, if any), or only the uploaded list.
 * Baaki = base − this month's Mila.
 */
async function computePending(fps: string, month: number, year: number) {
  const base = getBaakiBase()
  const thisMonth = await ensureTx(fps, month, year)
  const master = await store.getMaster(fps)
  const hasMaster = !!master?.rows.length

  let pending: PendingItem[]
  let baseTotal: number
  let listAvailable = true
  let oldNumbers = 0   // months (or 1 = the uploaded list) with the old card numbers
  let listUsed = 0
  let notListed: TxRow[] = []
  if (base === "registered") {
    if (master && hasMaster && !sameNumbering(master.rows.map(r => r.rc_number), thisMonth.map(r => r.card_number))) {
      pending = []
      baseTotal = 0
      listAvailable = false
      oldNumbers = 1
    } else if (master && hasMaster) {
      const list = usableList(master.rows, thisMonth.map(r => r.card_number))
      const inList = new Set(list.map(r => r.rc_number))
      pending = pendingFromMaster(list, thisMonth)
      baseTotal = listUsed = list.length
      notListed = thisMonth.filter(r => !inList.has(r.card_number))
    } else {
      pending = []
      baseTotal = 0
      listAvailable = false
    }
  } else {
    // Older months are asked for together (the portal queue runs 2 at a time).
    const months = monthsBefore(month, year, baseMonths(base))
    const previous: TxRow[][] = await Promise.all(months.map(([m, y]) =>
      ensureTx(fps, m, y, "history").catch(e => { log.warn("pending", `Month ${m}/${y} not available`, e); return [] as TxRow[] })))
    const res = pendingFromHistoryAndList(previous, thisMonth, master?.rows ?? [], hasNewNumbers(month, year))
    listUsed = res.list_used
    if (listUsed) notListed = res.not_listed
    pending = res.pending
    baseTotal = res.registered
    oldNumbers = res.old_months
    if (oldNumbers && !baseTotal) listAvailable = false
  }

  // Names and phone numbers saved on the phone (uploaded list, RC details, typed in).
  const names = new Map((master?.rows ?? []).map(r => [r.rc_number, r]))
  const phones = new Map((await store.listPhones(fps)).map(p => [p.rc_number, p]))
  const details = (await store.listRc(fps)).filter(d => d.month === month && d.year === year)
  const detailName = new Map(details.map(d => [d.rc_number, d.members[0]?.name ?? ""]))
  const enrich = (p: PendingItem): PendingItem => {
    const name = (p.member_name && p.member_name !== "—" ? p.member_name : "") || names.get(p.rc_number)?.member_name || phones.get(p.rc_number)?.name || detailName.get(p.rc_number) || "—"
    const phone = phones.get(p.rc_number)?.phone || names.get(p.rc_number)?.phone || ""
    return { ...p, member_name: name, ...(phone ? { phone } : {}) }
  }

  // Cards that took ration at another shop: RC details, the block scan, or marked by hand.
  const hits = new Map((await store.listElsewhere(fps, month, year)).map(h => [h.rc_number, h]))
  const split = splitBaaki(pending, fps, new Map(details.map(d => [d.rc_number, d])), hits)
  // "Took it nowhere" is only true once every other shop was read for each of these cards.
  const scan = await store.getScan(fps, month, year)
  const scanned = !!scan?.all && !!scan.finished_at
  const looked = new Set(scanned ? scan.checked : [])

  return {
    source: base, has_master: hasMaster, list_available: listAvailable, old_numbers: oldNumbers,
    list_used: listUsed, came: baseTotal - pending.length,
    not_listed: notListed.map(r => enrich({ rc_number: r.card_number, scheme: r.scheme, member_name: "—" })),
    base_total: baseTotal, distributed: thisMonth.length,
    pending: split.pending.map(enrich),
    elsewhere: [...split.elsewhere, ...split.partial].map(enrich),
    checked: scanned && split.pending.every(p => looked.has(p.rc_number)),
  }
}

export async function fetchPendingList(fps: string, month: number, year: number): Promise<PendingList> {
  return { fps_id: fps, month, year, ...(await computePending(fps, month, year)) }
}

// ── Captcha, RC details and the stock register ──────────────────────────────
// These portal pages need a captcha. The dealer reads and types it; the app
// never tries to solve it.

export async function getCaptcha(fps: string): Promise<Captcha> {
  return parseCaptcha(await portal(fps).get("/captcha/captcha-image", { t: String(Date.now()) }))
}

export const getSavedRc = (fps: string, rc: string, month: number, year: number) => store.getRc(fps, rc, month, year)

export async function fetchRcDetails(fps: string, rc: string, month: number, year: number, captcha: string, salt: string): Promise<RcDetails> {
  checkMonth(month, year)
  const data = await portal(fps).post("/sdms/SRC_Trans_Int", { month: String(month), year: String(year), src_no: rc, captcha: captcha.trim(), salt })
  const details = parseRcDetails(data, rc, month, year)
  await store.putRc(fps, details)
  // Keep the registered mobile number on the phone, unless the dealer typed one in.
  const withPhone = details.members.find(m => m.mobile)
  const existing = await store.getPhone(fps, rc)
  if (withPhone && existing?.source !== "manual") {
    await store.putPhone(fps, rc, withPhone.mobile, details.members[0]?.name ?? "", "portal")
  }
  return details
}

export const getSavedStockRegister = (fps: string, month: number, year: number) => store.getStockReg(fps, month, year)

export async function fetchStockRegister(fps: string, month: number, year: number, captcha: string, salt: string): Promise<StockRegister> {
  checkMonth(month, year)
  const data = await portal(fps).post("/fps/getfpsStockregisterwithcaptcha", { fps_id: fps, month: String(month), year: String(year), captcha: captcha.trim(), salt })
  const parsed = parseStockRegister(data)
  const reg: StockRegister = { fps_id: fps, month, year, ...parsed, fetched_at: new Date().toISOString() }
  await store.putStockReg(reg)
  return reg
}

// ── Marked by hand: "Dusri dukaan se liya" ───────────────────────────────────

export async function markElsewhere(fps: string, rc: string, month: number, year: number) {
  const old = await store.getElsewhere(fps, rc, month, year)
  if (old && old.source !== "manual") return   // already found by ePoS data
  await store.putElsewhere(fps, rc, month, year, { other_fps: "", date: "", wheat: 0, rice: 0, source: "manual" })
}

/** Undo a manual mark. Cards found by ePoS data can't be undone (the next check would find them again). */
export async function unmarkElsewhere(fps: string, rc: string, month: number, year: number) {
  const old = await store.getElsewhere(fps, rc, month, year)
  if (old?.source === "manual") await store.deleteElsewhere(fps, rc, month, year)
}

// ── Phone numbers (kept on the phone only) ───────────────────────────────────

export async function savePhone(fps: string, rc: string, phone: string, name = ""): Promise<string> {
  const p = normalizePhone(phone)
  if (!p) throw new Error("Enter a 10-digit mobile number")
  const old = await store.getPhone(fps, rc)
  await store.putPhone(fps, rc, p, name || old?.name || "", "manual")
  return p
}
export const removePhone = (fps: string, rc: string) => store.deletePhone(fps, rc)
export const getPhone = async (fps: string, rc: string) => (await store.getPhone(fps, rc))?.phone ?? ""

// ── Beneficiary list (uploaded by the dealer, kept on the phone) ─────────────

export async function fetchMasterStatus(fps: string): Promise<MasterStatus> {
  const m = await store.getMaster(fps)
  return { fps_id: fps, has_master: !!m?.rows.length, total: m?.rows.length ?? 0, uploaded_at: m?.uploaded_at ?? null }
}

/** The older CSV-only upload. The Baaki tab now uses saveRcList with lib/rcfile.ts. */
export async function uploadMaster(fps: string, file: File): Promise<MergeResult> {
  if (!file.name.toLowerCase().endsWith(".csv")) throw new Error("Only CSV files are accepted")
  if (file.size > 5 * 1024 * 1024) throw new Error("File is larger than 5 MB")
  const { rows, duplicates } = parseMasterCsv(await file.text())
  if (!rows.length) throw new Error("No RC numbers found. Add a column named 'rc_number' or 'RC Number'.")
  const existing = (await store.getMaster(fps))?.rows ?? []
  const merged = mergeMaster(existing, rows, duplicates)
  await store.putMaster({ fps_id: fps, rows: merged.rows, uploaded_at: new Date().toISOString() })
  return merged.result
}

/** Save the RCs read from an Excel or CSV file: add them to the saved list, or replace it. */
export async function saveRcList(fps: string, file: RcFile, mode: "add" | "replace"): Promise<MergeResult> {
  const saved = (await store.getMaster(fps))?.rows ?? []
  // Replacing keeps the names and numbers already saved for cards that are in the new file.
  const inFile = new Set(file.rows.map(r => r.rc_number))
  const merged = mergeMaster(mode === "add" ? saved : saved.filter(r => inFile.has(r.rc_number)), file.rows, file.duplicates)
  await store.putMaster({ fps_id: fps, rows: merged.rows, uploaded_at: new Date().toISOString() })
  return merged.result
}

/** Cards that came to the shop but are missing from the uploaded list. */
export async function addToRcList(fps: string, items: PendingItem[]): Promise<MergeResult> {
  const rows: MasterRow[] = items.map(x => ({ rc_number: x.rc_number, scheme: x.scheme, member_name: x.member_name === "—" ? "" : x.member_name }))
  return saveRcList(fps, { rows, duplicates: 0, bad: [] }, "add")
}

/** Forget the uploaded list. Baaki goes back to the last months only. */
export const removeRcList = (fps: string) => store.deleteMaster(fps)

// ── Manual stock entry (fallback when the register can't be fetched) ────────

export async function fetchStock(fps: string, month: number, year: number): Promise<Stock> {
  const s = await store.getStock(fps, month, year)
  const base = s ?? { fps_id: fps, month, year, wheat_allocated: 0, wheat_distributed: 0, rice_allocated: 0, rice_distributed: 0, notes: "", updated_at: null }
  return {
    fps_id: fps, month, year,
    wheat_allocated: base.wheat_allocated, wheat_distributed: base.wheat_distributed,
    rice_allocated: base.rice_allocated, rice_distributed: base.rice_distributed,
    notes: base.notes,
    has_data: !!s,
    wheat_balance: round(base.wheat_allocated - base.wheat_distributed),
    rice_balance: round(base.rice_allocated - base.rice_distributed),
    updated_at: s?.updated_at ?? null,
  }
}

export async function saveStock(data: StockInput): Promise<{ saved: true }> {
  checkMonth(data.month, data.year)
  await store.putStock(data)
  return { saved: true }
}

// ── Settings ──────────────────────────────────────────────────────────────────

export const clearShop = async (fps: string) => { await store.clearShop(fps); _resetSession() }
export const clearAll = async () => { await store.clearAll(); _resetSession() }
export const cacheStats = () => store.counts()

/** Can the phone reach the portal right now? */
export async function checkPortal(): Promise<boolean> {
  if (!isNative()) return false
  try {
    const now = new Date()
    await portal().post("/api/DetailedTrans/office", { date: firstDay(now.getMonth() + 1, now.getFullYear()), month: now.getMonth() + 1, year: now.getFullYear(), distCode: "201" })
    return true
  } catch (e) {
    log.warn("settings", "Portal check failed", e)
    return false
  }
}

export function monthName(m: number) {
  return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1] ?? ""
}
