// The other-shop check. A Baaki card may have taken ration at another dealer
// (portability). When the dealer presses the button on the Baaki screen, this
// reads the transaction lists of the other shops in the same block, 2 at a time, and saves only the matches:
// RC, other shop, date, kg. Other dealers' data is not kept.
//
// Shops whose cards come to this shop are read first (portability mostly goes
// between neighbours), so most finds show up in the first few seconds. Shops
// with no portability are skipped: one of this shop's cards taking ration
// there would count as portability. Next time only shops whose portability
// count went up are read again, and only the cards still in Baaki are looked for. Progress is saved after each
// shop, so a stopped check carries on where it left off.
//
// An uploaded RC list also has regular visitors whose home is another shop. If
// they collect there, it is not portability, so with a list every shop that
// has transactions is read.
import { askDate, ensureTx, fetchDealer, fetchPendingList, fetchShopList } from "./api"
import { groupByCard, neighboursFirst, parseRc, parseShopCounts, prevMonth } from "./logic"
import { log } from "./log"
import { isPaid } from "./plan"
import { portal } from "./portal"
import { store, type ScanState } from "./store"
import type { TxRow } from "./types"

export interface ScanProgress {
  fps: string
  month: number
  year: number
  running: boolean
  done: number      // shops read in this run
  total: number     // shops to read in this run
  found: number     // cards found at other shops in this run
  finished_at: string | null
  error?: string
}

const WORKERS = 2
type Listener = (p: ScanProgress) => void
const listeners = new Set<Listener>()
let current: { key: string; progress: ScanProgress; cancelled: boolean; promise: Promise<ScanProgress> } | null = null

export function subscribeScan(fn: Listener): () => void {
  listeners.add(fn)
  if (current) fn(current.progress)
  return () => { listeners.delete(fn) }
}

const emit = (p: ScanProgress) => { for (const l of listeners) l({ ...p }) }
const keyOf = (fps: string, m: number, y: number) => `${fps}|${y}|${m}`

/** The last saved result, for showing "checked at …" before a new run. */
export async function lastScan(fps: string, m: number, y: number): Promise<ScanState | undefined> {
  return store.getScan(fps, m, y)
}

/**
 * Start the check for a shop and month (only from the button; a paid feature).
 * Pressing again while it runs returns the running check.
 * Starting another shop/month stops the one running.
 */
export function startScan(fps: string, month: number, year: number): Promise<ScanProgress> {
  if (!isPaid()) {
    return Promise.resolve({ fps, month, year, running: false, done: 0, total: 0, found: 0, finished_at: null })
  }
  const key = keyOf(fps, month, year)
  if (current && current.key === key) return current.promise
  if (current) current.cancelled = true
  const job = {
    key, cancelled: false,
    progress: { fps, month, year, running: true, done: 0, total: 0, found: 0, finished_at: null } as ScanProgress,
    promise: null as unknown as Promise<ScanProgress>,
  }
  current = job
  job.promise = run(job).finally(() => { if (current === job) current = null })
  return job.promise
}

/** For tests. */
export function _resetScan() { current = null; listeners.clear() }

async function run(job: { key: string; progress: ScanProgress; cancelled: boolean }): Promise<ScanProgress> {
  const p = job.progress
  const { fps, month, year } = p
  emit(p)
  try {
    const dealer = await fetchDealer(fps)
    const baaki = await fetchPendingList(fps, month, year)
    const targets = new Set(baaki.pending.map(x => x.rc_number))
    const all = baaki.list_used > 0
    const count = (s: { avail_trans: number; avail_port_trans: number }) => (all ? s.avail_trans : s.avail_port_trans)
    if (!targets.size) return finish(job)

    const date = askDate(month, year)
    const shops = parseShopCounts((await fetchShopList(fps, month, year, dealer, { background: true, fresh: true })).data)

    let state = await store.getScan(fps, month, year)
    const newCards = !state || [...targets].some(rc => !state!.checked.includes(rc))
    if (!state || newCards || !!state.all !== all) {
      // Cards not looked for before: every shop has to be read again.
      state = { key: "", fps_id: fps, month, year, all, dealers: {}, checked: [...targets], total: 0, finished_at: null, updated_at: "" }
    }
    const st = state
    const own: TxRow[][] = [await ensureTx(fps, month, year).catch(() => [])]
    let [pm, py] = [month, year]
    for (let i = 0; i < 3; i++) { [pm, py] = prevMonth(pm, py); own.push((await store.getTx(fps, pm, py))?.rows ?? []) }
    const todo = neighboursFirst(
      shops.filter(s => s.fps_id !== fps && count(s) > 0 && st.dealers[s.fps_id] !== count(s)), own)
    p.total = todo.length
    st.total = todo.length
    st.finished_at = null
    await store.putScan(st)
    emit(p)

    let next = 0
    const worker = async () => {
      while (!job.cancelled && next < todo.length) {
        const shop = todo[next++]
        try {
          const raw = parseRc(await portal(fps).post("/api/DetailedTrans/Rc",
            { date, distCode: dealer.dist_code, afsoCode: dealer.afso_code, fpsId: shop.fps_id }, { background: true }))
          for (const card of groupByCard(raw.filter(r => targets.has(r.card)), month, year)) {
            // Claim the card before any await, so the other worker can't count it again.
            if (!targets.delete(card.card_number)) continue
            const old = await store.getElsewhere(fps, card.card_number, month, year)
            if (old?.source === "details") continue
            await store.putElsewhere(fps, card.card_number, month, year, {
              other_fps: shop.fps_id, date: card.txns[0]?.date ?? "", wheat: card.wheat, rice: card.rice, source: "scan",
            })
            p.found++
          }
          st.dealers[shop.fps_id] = count(shop)
          await store.putScan(st)
        } catch (e) {
          log.warn("scan", `Shop ${shop.fps_id} could not be read`, e)
        }
        p.done++
        emit(p)
      }
    }
    await Promise.all(Array.from({ length: WORKERS }, worker))
    if (job.cancelled) { p.running = false; emit(p); return p }
    st.finished_at = new Date().toISOString()
    await store.putScan(st)
    return finish(job, st.finished_at)
  } catch (e) {
    log.warn("scan", `Other-shop check for ${fps} ${month}/${year} stopped`, e)
    p.running = false
    p.error = e instanceof Error ? e.message : String(e)
    emit(p)
    return p
  }
}

function finish(job: { progress: ScanProgress }, at = new Date().toISOString()) {
  job.progress.running = false
  job.progress.finished_at = at
  emit(job.progress)
  return job.progress
}
