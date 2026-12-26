// Pure functions (no network, no storage) so they are easy to unit test.
import Papa from "papaparse"
import type {
  AuthLine, Captcha, Elsewhere, EntLine, Member, MasterRow, MergeResult, MonthSummary,
  PendingItem, PortalTxnLine, RcDetails, StockLine, TxRow, Txn,
} from "./types"

// ── Months ────────────────────────────────────────────────────────────────────

export function prevMonth(month: number, year: number): [number, number] {
  return month === 1 ? [12, year - 1] : [month - 1, year]
}

export function nextMonth(month: number, year: number): [number, number] {
  return month === 12 ? [1, year + 1] : [month + 1, year]
}

export function lastDay(month: number, year: number): string {
  const d = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

export function firstDay(month: number, year: number): string {
  return `${year}-${String(month).padStart(2, "0")}-01`
}

/** A date ("2026-12-25") and up to `n` days before it, newest first. `sameMonth` stops at the 1st. */
export function daysBack(date: string, n: number, sameMonth: boolean): string[] {
  const [y, m, d] = date.split("-").map(Number)
  return Array.from({ length: n + 1 }, (_, i) => new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10))
    .filter(x => !sameMonth || x.slice(0, 7) === date.slice(0, 7))
}

export function validMonth(month: number, year: number): boolean {
  return Number.isInteger(month) && Number.isInteger(year) && month >= 1 && month <= 12 && year >= 2015 && year <= 2100
}

// ── FPS ID ────────────────────────────────────────────────────────────────────

/** Typing DEMO as the FPS ID opens a made-up shop, also inside the Android app (for Google Play reviewers). */
export const DEMO_FPS = "DEMO"
export const isDemoFps = (fps: string) => fps === DEMO_FPS

/** FPS ID as typed or from the URL: DEMO (any case), else digits only. */
export function cleanFpsId(v: string): string {
  const s = v.trim().toUpperCase()
  return s === DEMO_FPS ? DEMO_FPS : v.replace(/\D/g, "")
}

/** Bihar FPS IDs: "1" + distCode(3) + rest, e.g. "122300000001" → "223". */
export function extractDistCode(fpsId: string): string | null {
  if (isDemoFps(fpsId)) return "000"
  if (/^1\d{3}\d+$/.test(fpsId)) return fpsId.slice(1, 4)
  return null
}

export function isValidFpsId(fpsId: string): boolean {
  return isDemoFps(fpsId) || /^\d{8,16}$/.test(fpsId) && extractDistCode(fpsId) !== null
}

// ── Portal responses → normalised rows ────────────────────────────────────────

type Json = Record<string, unknown>

function rowsOf(data: unknown): Json[] {
  if (Array.isArray(data)) return data as Json[]
  if (data && typeof data === "object") {
    const d = (data as Json).data
    if (Array.isArray(d)) return d as Json[]
  }
  return []
}

export function parseBlocks(data: unknown): { afso_code: string; afso_name: string }[] {
  return rowsOf(data)
    .filter(r => r.afso_code)
    .map(r => ({ afso_code: String(r.afso_code), afso_name: String(r.afso_name_en ?? "") }))
}

export interface FpsListRow {
  fps_id: string
  del_name: string
  dist_code: string
  dist_name: string
  afso_code: string
  afso_name: string
  total_cards: number
}

export function parseFpsList(data: unknown, distCode: string, afsoCode: string): FpsListRow[] {
  return rowsOf(data)
    .filter(r => r.fps_id)
    .map(r => ({
      fps_id: String(r.fps_id),
      del_name: String(r.del_name ?? ""),
      dist_code: String(r.dist_code ?? distCode),
      dist_name: String(r.dist_name ?? ""),
      afso_code: String(r.afso_code ?? afsoCode),
      afso_name: String(r.afso_name_en ?? ""),
      total_cards: Number(r.total_cards ?? 0) || 0,
    }))
}

export interface RawTxn { card: string; scheme: string; txn: Txn }

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim()

/**
 * The portal's txn_id carries the time: "...20261212125556731PDSBR..." is
 * 12 Dec 2026, 12:55:56. Returns "12:55", or "" if it can't be read or the
 * date doesn't match the row's date.
 */
export function timeFromTxnId(txnId: string, date: string): string {
  const m = /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\d{3}PDSBR/i.exec(txnId)
  if (!m) return ""
  if (date && `${m[1]}-${m[2]}-${m[3]}` !== date) return ""
  const h = Number(m[4]), mi = Number(m[5])
  if (h > 23 || mi > 59) return ""
  return `${m[4]}:${m[5]}`
}

/** Rc endpoint → one entry per transaction. [] for the portal's "no data" (status 204) reply. */
export function parseRc(data: unknown): RawTxn[] {
  if (data && typeof data === "object" && !Array.isArray(data) && (data as Json).status === 204) return []
  const out: RawTxn[] = []
  for (const r of rowsOf(data)) {
    const card = str(r.existing_rc_number)
    if (!card) continue
    const date = str(r.login_time).slice(0, 10)
    const txnId = str(r.txn_id)
    let wheat = 0, rice = 0
    for (const c of Array.isArray(r.commodities) ? (r.commodities as Json[]) : []) {
      const name = str(c.name).toLowerCase()
      if (name.includes("wheat") || name.includes("gehu")) wheat += num(c.qty)
      else if (name.includes("rice") || name.includes("chawal")) rice += num(c.qty)
    }
    out.push({
      card,
      scheme: str(r.scheme_short_name).toUpperCase(),
      txn: {
        txn_id: txnId,
        date,
        time: timeFromTxnId(txnId, date) || (str(r.login_time).length > 10 ? str(r.login_time).slice(11, 16) : ""),
        wheat, rice,
        receipt_id: str(r.receipt_id),
        auth: str(r.trans_status).toUpperCase(),
        linked_fps: str(r.port_check),
        amount: num(r.amount),
      },
    })
  }
  return out
}

/**
 * One row per ration card, keeping every transaction. A card that came twice
 * (say wheat one day, rice another) is one Mila card with 2 transactions.
 * Keeps this month's rows and the next month's (Bihar distribution sometimes
 * runs a few days into the next month). The same txn_id twice is counted once.
 */
export function groupByCard(raw: RawTxn[], month: number, year: number): TxRow[] {
  const [nm, ny] = nextMonth(month, year)
  const p1 = `${year}-${String(month).padStart(2, "0")}-`
  const p2 = `${ny}-${String(nm).padStart(2, "0")}-`
  const cards = new Map<string, TxRow>()
  const seenTxn = new Set<string>()
  for (const r of raw) {
    const d = r.txn.date
    if (d && !(d.startsWith(p1) || d.startsWith(p2))) continue
    if (r.txn.txn_id) {
      if (seenTxn.has(r.txn.txn_id)) continue
      seenTxn.add(r.txn.txn_id)
    }
    let c = cards.get(r.card)
    if (!c) {
      c = { card_number: r.card, collection_date: "", scheme: r.scheme, txns: [], wheat: 0, rice: 0 }
      cards.set(r.card, c)
    }
    if (!c.scheme && r.scheme) c.scheme = r.scheme
    c.txns.push(r.txn)
    c.wheat = round2(c.wheat + r.txn.wheat)
    c.rice = round2(c.rice + r.txn.rice)
  }
  for (const c of cards.values()) {
    c.txns.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    const f = c.txns[0]
    c.collection_date = f ? `${f.date}${f.time ? " " + f.time : ""}` : ""
  }
  return [...cards.values()]
}

export const txnCount = (rows: TxRow[]) => rows.reduce((n, r) => n + r.txns.length, 0)

const round2 = (n: number) => Math.round(n * 100) / 100

/** The portal's per-shop numbers from the /fps list. */
export function parseSummary(row: Json | undefined): MonthSummary | null {
  if (!row) return null
  return {
    total_cards: num(row.total_cards),
    avail_cards: num(row.avail_cards),
    avail_trans: num(row.avail_trans),
    avail_port_cards: num(row.avail_port_cards),
    avail_port_trans: num(row.avail_port_trans),
  }
}

/** Every shop in a block with its transaction count this month (from the /fps list). */
export function parseShopCounts(data: unknown): { fps_id: string; avail_trans: number; avail_port_trans: number }[] {
  return rowsOf(data).filter(r => str(r.fps_id)).map(r => ({
    fps_id: str(r.fps_id), avail_trans: num(r.avail_trans),
    // older replies without the field: fall back to all transactions
    avail_port_trans: r.avail_port_trans === undefined || r.avail_port_trans === null ? num(r.avail_trans) : num(r.avail_port_trans),
  }))
}

/**
 * Order other shops so the likely ones come first: shops whose cards come to
 * this shop (from port_check in this shop's own transactions) usually also
 * receive this shop's cards. Then by how much portability each shop has.
 */
export function neighboursFirst<T extends { fps_id: string; avail_port_trans: number }>(shops: T[], ownRows: TxRow[][]): T[] {
  const visits = new Map<string, number>()
  for (const month of ownRows) for (const r of month) for (const t of r.txns) {
    if (t.linked_fps && /^\d+$/.test(t.linked_fps)) visits.set(t.linked_fps, (visits.get(t.linked_fps) ?? 0) + 1)
  }
  return [...shops].sort((a, b) =>
    (visits.get(b.fps_id) ?? 0) - (visits.get(a.fps_id) ?? 0) || b.avail_port_trans - a.avail_port_trans)
}

export function findFpsRow(data: unknown, fps: string): Json | undefined {
  return rowsOf(data).find(r => str(r.fps_id) === fps)
}

/**
 * Keep saved data if the portal sends nothing back (review item #10): a
 * refresh must never wipe good data.
 */
export function chooseRows(existing: TxRow[] | null, fetched: TxRow[]): { rows: TxRow[]; keptOld: boolean } {
  if (fetched.length === 0 && existing && existing.length > 0) return { rows: existing, keptOld: true }
  return { rows: fetched, keptOld: false }
}

// ── Captcha, RC details, stock register ──────────────────────────────────────

/** captcha-image → an <img> src and the salt that must go back with the answer. */
export function parseCaptcha(data: unknown): Captcha {
  const d = (data && typeof data === "object" ? data : {}) as Json
  const img = str(d.image)
  const salt = str(d.salt)
  if (!img || !salt) throw new Error("Captcha not received")
  const src = img.startsWith("data:") ? img
    : img.startsWith("PHN2") ? `data:image/svg+xml;base64,${img}`
    : img.startsWith("iVBOR") ? `data:image/png;base64,${img}`
    : `data:image/jpeg;base64,${img}`
  return { image: src, salt }
}

export class PortalReplyError extends Error {}

/** Indian mobile number → 10 digits, or "" if it isn't one. */
export function normalizePhone(v: string): string {
  let d = (v || "").replace(/\D/g, "")
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2)
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d) ? d : ""
}

const GENDER: Record<string, string> = { "1": "M", "2": "F", "3": "O" }

export function parseRcDetails(data: unknown, rc: string, month: number, year: number): RcDetails {
  const d = (data && typeof data === "object" ? data : {}) as Json
  const members = Array.isArray(d.beneficaryMemberList) ? (d.beneficaryMemberList as Json[]) : []
  if (num(d.respcode) !== 200 || members.length === 0) {
    throw new PortalReplyError(str(d.respmsg) || "No details returned")
  }
  const list = (k: string) => (Array.isArray(d[k]) ? (d[k] as Json[]) : [])
  const m0 = members[0]
  return {
    rc_number: rc, month, year,
    scheme: str(m0.scheme_short_name).toUpperCase(),
    fps_id: str(m0.fps_id),
    members: members.map((m): Member => ({
      name: str(m.member_name_en),
      age: str(m.member_age),
      gender: GENDER[str(m.gender_type_gt_type_id)] ?? "",
      mobile: normalizePhone(str(m.mob_no)),
      seeded: str(m.uid).toLowerCase() === "seeded",
      ekyc: !!str(m.kyc_uid) && !/^(n|no|false|0)$/i.test(str(m.kyc_uid)),
      active: !/^(n|no|false|0|inactive)$/i.test(str(m.active)),
    })),
    entitlement: list("benficaryEntitlementList").map((e): EntLine => ({
      item: str(e.comm_name_eng), unit: str(e.unit_type) || "Kg",
      allocated: num(e.allocation_qty), left: num(e.bal_quantity_entitled),
    })),
    auths: list("benficaryAuthenticationsList").map((a): AuthLine => ({
      type: str(a.auth_type), ok: /^(y|00|0|success)/i.test(str(a.response_code)) || !str(a.error_desc),
      message: str(a.error_desc), member: str(a.member_name_en), date: str(a.auth_time), fps: str(a.fps_id),
    })),
    txns: list("benficaryTransList").map((t): PortalTxnLine => ({
      date: str(t.avail_date), member: str(t.availed_member_name), type: str(t.trans_status), fps: str(t.port_fpsid),
      items: (Array.isArray(t.commoditylist) ? (t.commoditylist as Json[]) : [])
        .map(c => ({ name: str(c.comm_short) || str(c.comm_name_en), qty: num(c.allot_qty) })),
    })),
    fetched_at: new Date().toISOString(),
  }
}

/** True if any item still has ration left to take this month. */
export const hasBalance = (d: RcDetails) => d.entitlement.some(e => e.left > 0)

/** "12-12-2026" → "2026-12-12" (RC details use day-first dates). */
export function isoDate(d: string): string {
  const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(d)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : d
}

/**
 * Sorts Baaki candidates (cards that did not come to this shop) into:
 *   pending   — not found anywhere
 *   elsewhere — took ration at another shop
 *   partial   — took part of it at another shop, some still left
 * Saved RC details are the most reliable source, then the block scan, then a
 * manual mark. If RC details show nothing taken anywhere, a manual mark is
 * flagged (manual_conflict) and the card stays in Baaki.
 */
export function splitBaaki(
  cands: PendingItem[], ownFps: string,
  details: Map<string, RcDetails>, hits: Map<string, Elsewhere>,
): { pending: PendingItem[]; elsewhere: PendingItem[]; partial: PendingItem[] } {
  const pending: PendingItem[] = [], elsewhere: PendingItem[] = [], partial: PendingItem[] = []
  for (const c of cands) {
    const d = details.get(c.rc_number)
    const hit = hits.get(c.rc_number)
    if (d) {
      const other = d.txns.filter(t => t.fps && t.fps !== ownFps)
      if (other.length) {
        let wheat = 0, rice = 0
        for (const t of other) for (const it of t.items) {
          if (/wheat/i.test(it.name)) wheat += it.qty
          else if (/rice/i.test(it.name)) rice += it.qty
        }
        const e: Elsewhere = { other_fps: other[0].fps, date: isoDate(other[0].date), wheat: round2(wheat), rice: round2(rice), source: "details" }
        if (hasBalance(d)) partial.push({ ...c, partial: true, elsewhere: e })
        else elsewhere.push({ ...c, elsewhere: e })
        continue
      }
      const tookNothing = d.txns.length === 0 && d.entitlement.every(e => e.left >= e.allocated)
      if (tookNothing && (!hit || hit.source === "manual")) {
        pending.push(hit ? { ...c, manual_conflict: true } : c)
        continue
      }
    }
    if (hit) elsewhere.push({ ...c, elsewhere: hit })
    else pending.push(c)
  }
  return { pending, elsewhere, partial }
}

/**
 * Stock register → lines per commodity. Wheat left = wheat closing balance;
 * rice left = all rice types added together (one type can be negative on the
 * portal while another is positive).
 */
export function parseStockRegister(data: unknown): { lines: StockLine[]; wheat_left: number; rice_left: number; refreshed: string } {
  const rows = rowsOf(data)
  if (!rows.length) throw new PortalReplyError("No stock data returned")
  let wheat = 0, rice = 0, refreshed = ""
  const lines = rows.filter(r => str(r.commNameEn)).map(r => {
    const item = str(r.commNameEn)
    const closing = num(r.cb)
    if (/wheat/i.test(item)) wheat += closing
    else if (/rice/i.test(item)) rice += closing
    refreshed ||= str(r.refreshTime).slice(0, 16)
    return {
      item, unit: str(r.commMeasureUnit) || "Kg",
      allotted: num(r.allottedQty), opening: num(r.ob), received: num(r.receivedQty),
      issued: num(r.issuedQty), closing,
    }
  })
  return { lines, wheat_left: round2(wheat), rice_left: round2(rice), refreshed }
}

// ── Stats ─────────────────────────────────────────────────────────────────────

export function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0
}

export function hoursSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return null
  return Math.round(((now - t) / 3_600_000) * 10) / 10
}

// ── Pending (baaki) list ─────────────────────────────────────────────────────

/**
 * In December 2026 ePoS gave every ration card a new number (12 digits instead
 * of 20 or 24), and nothing in its replies links the old number to the new one.
 * Two lists can only be compared if they share a number length; otherwise every
 * old card would wrongly look like Baaki. Empty lists are fine.
 */
export function sameNumbering(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return true
  const lengths = new Set(b.map(c => c.length))
  return a.some(c => lengths.has(c.length))
}

export function pendingFromMaster(master: MasterRow[], thisMonth: TxRow[]): PendingItem[] {
  const got = new Set(thisMonth.map(r => r.card_number))
  return master
    .filter(m => !got.has(m.rc_number))
    .sort((a, b) => (a.scheme + a.rc_number).localeCompare(b.scheme + b.rc_number))
    .map(m => ({ rc_number: m.rc_number, scheme: m.scheme, member_name: m.member_name || "—" }))
}

/**
 * Baaki = unique RCs seen in the previous N months − RCs that got ration (Mila)
 * this month. `previous` must be most recent month first. Months that still
 * have the old card numbers are left out and counted in `old_months`.
 */
export function pendingFromHistory(previous: TxRow[][], thisMonth: TxRow[]) {
  const numbers = (rows: TxRow[]) => rows.map(r => r.card_number)
  // Before anyone has come this month, the latest month shows which numbers are in use.
  const current = numbers(thisMonth.length ? thisMonth : previous.find(m => m.length) ?? [])
  const usable = previous.filter(m => sameNumbering(numbers(m), current))
  const scheme = new Map<string, string>()
  for (const month of usable) {
    for (const r of month) {
      if (!scheme.has(r.card_number)) scheme.set(r.card_number, r.scheme)
    }
  }
  const collected = new Set(thisMonth.map(r => r.card_number))
  const pending = [...scheme.keys()].filter(c => !collected.has(c)).sort()
  return {
    old_months: previous.length - usable.length,
    registered: scheme.size,
    collected: collected.size,
    pending: pending.map(c => ({ rc_number: c, scheme: scheme.get(c) ?? "", member_name: "—" })),
  }
}

/**
 * How many different cards came in these months (newest month first). If the
 * newest month has the new card numbers, months with only old ones are left
 * out; `used` says which months were counted.
 */
export function uniqueCards(months: string[][]): { cards: number; used: boolean[] } {
  const newest = months.find(m => m.length) ?? []
  const used = months.map(m => m.length > 0 && sameNumbering(m, newest))
  return { cards: new Set(months.filter((_, i) => used[i]).flat()).size, used }
}

/** New ration card numbers (December 2026 on) have 12 digits. */
export const isNewRc = (rc: string) => /^\d{12}$/.test(rc)
export const hasNewNumbers = (month: number, year: number) => year * 12 + month >= 2026 * 12 + 12

/** The uploaded cards that can be compared with `current`: none if the numbers are of another kind. */
export function usableList(list: MasterRow[], current: string[]): MasterRow[] {
  if (!sameNumbering(list.map(r => r.rc_number), current)) return []
  return current.length && current.every(isNewRc) ? list.filter(r => isNewRc(r.rc_number)) : list
}

/**
 * Baaki from the last months together with the dealer's uploaded RC list. Each
 * card counts once. In December 2026 the older months still have old numbers,
 * so only the uploaded list is left; from January both count.
 */
export function pendingFromHistoryAndList(previous: TxRow[][], thisMonth: TxRow[], list: MasterRow[], newNumbers: boolean) {
  const numbers = (rows: TxRow[]) => rows.map(r => r.card_number)
  let months = previous
  let mine: MasterRow[]
  if (!thisMonth.length && newNumbers && list.some(r => isNewRc(r.rc_number))) {
    // Nobody has come yet this month: only cards with new numbers can come.
    mine = list.filter(r => isNewRc(r.rc_number))
    months = previous.filter(m => numbers(m).some(isNewRc))
  } else {
    mine = usableList(list, numbers(thisMonth.length ? thisMonth : previous.find(m => m.length) ?? []))
  }
  const listRows: TxRow[] = mine.map(r => ({ card_number: r.rc_number, collection_date: "", scheme: r.scheme, txns: [], wheat: 0, rice: 0 }))
  const res = pendingFromHistory([...months, listRows], thisMonth)
  const base = new Set([...previous, listRows].flatMap(numbers))
  return {
    ...res,
    old_months: res.old_months + previous.length - months.length,
    list_used: mine.length,
    not_listed: thisMonth.filter(r => !base.has(r.card_number)),
  }
}

// ── Beneficiary list upload ───────────────────────────────────────────────────

const RC_COLS = ["rc_number", "rc number", "rc", "rc no", "card_number", "card number"]
const SCHEME_COLS = ["scheme", "category"]
const NAME_COLS = ["member_name", "member name", "name"]
const PHONE_COLS = ["phone", "mobile", "mobile number", "mobile_no", "mob_no", "phone number"]

function pick(row: Record<string, string>, names: string[]): string {
  for (const key of Object.keys(row)) {
    if (names.includes(key.trim().toLowerCase())) return (row[key] ?? "").trim()
  }
  return ""
}

export function parseMasterCsv(text: string): { rows: MasterRow[]; duplicates: number } {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: true,
  })
  const byRc = new Map<string, MasterRow>()
  let duplicates = 0
  for (const row of parsed.data) {
    const rc = pick(row, RC_COLS)
    if (!rc) continue
    if (byRc.has(rc)) duplicates++
    // Last occurrence wins, so a corrected row further down the file is used.
    const phone = normalizePhone(pick(row, PHONE_COLS))
    byRc.set(rc, { rc_number: rc, scheme: pick(row, SCHEME_COLS).toUpperCase(), member_name: pick(row, NAME_COLS), ...(phone ? { phone } : {}) })
  }
  return { rows: [...byRc.values()], duplicates }
}

/**
 * Review item #3: merge an uploaded list into the saved one instead of
 * replacing it. Nothing is ever deleted; a blank field never overwrites a filled one.
 */
export function mergeMaster(existing: MasterRow[], incoming: MasterRow[], duplicatesInFile = 0): { rows: MasterRow[]; result: MergeResult } {
  const map = new Map(existing.map(r => [r.rc_number, r]))
  let added = 0, updated = 0, unchanged = 0
  for (const r of incoming) {
    const old = map.get(r.rc_number)
    if (!old) {
      map.set(r.rc_number, r)
      added++
      continue
    }
    const merged: MasterRow = {
      rc_number: r.rc_number,
      scheme: r.scheme || old.scheme,
      member_name: r.member_name || old.member_name,
      ...((r.phone || old.phone) ? { phone: r.phone || old.phone } : {}),
    }
    if (merged.scheme !== old.scheme || merged.member_name !== old.member_name || merged.phone !== old.phone) {
      map.set(r.rc_number, merged)
      updated++
    } else {
      unchanged++
    }
  }
  const rows = [...map.values()]
  return { rows, result: { added, updated, unchanged, duplicates_in_file: duplicatesInFile, total: rows.length } }
}
