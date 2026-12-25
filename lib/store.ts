// On-phone storage (IndexedDB). Nothing here ever leaves the device.
//
// Schema changes: bump DB_VERSION and add a step in upgrade() — each step runs
// once, in order, so existing users keep their data (review item #21).
import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import type { Dealer, Elsewhere, MasterRow, MonthSummary, RcDetails, StockInput, StockRegister, TxRow } from "./types"

export interface MonthTx { key: string; fps_id: string; month: number; year: number; rows: TxRow[]; fetched_at: string }
export interface SavedSummary extends MonthSummary { key: string; fps_id: string; fetched_at: string }
export interface Master { fps_id: string; rows: MasterRow[]; uploaded_at: string }
export interface StockRow extends StockInput { key: string; updated_at: string }
export interface SavedRc extends RcDetails { key: string; fps_id: string }
export interface SavedStockReg extends StockRegister { key: string }
export interface ElsewhereRow extends Elsewhere { key: string; fps_id: string; month: number; year: number; rc_number: string; updated_at: string }
/** Progress of the other-shop check for one shop and month (so it can resume). */
export interface ScanState {
  key: string; fps_id: string; month: number; year: number
  all?: boolean                     // also reads shops without portability (uploaded list in use)
  dealers: Record<string, number>  // other shop → its portability (or, with `all`, transaction) count when last read
  checked: string[]                 // Baaki cards this pass looks for
  total: number                     // shops to read in this pass
  finished_at: string | null
  updated_at: string
}
export interface PhoneRow { key: string; fps_id: string; rc_number: string; phone: string; name: string; source: "manual" | "csv" | "portal"; updated_at: string }

interface Schema extends DBSchema {
  dealers: { key: string; value: Dealer }
  tx: { key: string; value: MonthTx; indexes: { by_fps: string } }
  summary: { key: string; value: SavedSummary; indexes: { by_fps: string } }
  master: { key: string; value: Master }
  stock: { key: string; value: StockRow; indexes: { by_fps: string } }
  rcinfo: { key: string; value: SavedRc; indexes: { by_fps: string } }
  stockreg: { key: string; value: SavedStockReg; indexes: { by_fps: string } }
  phones: { key: string; value: PhoneRow; indexes: { by_fps: string } }
  elsewhere: { key: string; value: ElsewhereRow; indexes: { by_fps: string } }
  scan: { key: string; value: ScanState; indexes: { by_fps: string } }
}

const DB_NAME = "dealerhisab"
const DB_VERSION = 3
const ALL = ["dealers", "tx", "summary", "master", "stock", "rcinfo", "stockreg", "phones", "elsewhere", "scan"] as const
const BY_FPS = ["tx", "summary", "stock", "rcinfo", "stockreg", "phones", "elsewhere", "scan"] as const

let dbp: Promise<IDBPDatabase<Schema>> | null = null

export function db(): Promise<IDBPDatabase<Schema>> {
  if (!dbp) {
    dbp = openDB<Schema>(DB_NAME, DB_VERSION, {
      upgrade(d, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          d.createObjectStore("dealers", { keyPath: "fps_id" })
          d.createObjectStore("tx", { keyPath: "key" }).createIndex("by_fps", "fps_id")
          d.createObjectStore("master", { keyPath: "fps_id" })
          d.createObjectStore("stock", { keyPath: "key" }).createIndex("by_fps", "fps_id")
        }
        if (oldVersion < 2) {
          // v1 kept one row per card and dropped repeat transactions; v2 keeps
          // them all, so old month copies are cleared and fetched again.
          if (oldVersion >= 1) {
            void tx.objectStore("tx").clear()
            const names = d.objectStoreNames as DOMStringList
            if (names.contains("ent")) d.deleteObjectStore("ent" as never)
          }
          d.createObjectStore("summary", { keyPath: "key" }).createIndex("by_fps", "fps_id")
          d.createObjectStore("rcinfo", { keyPath: "key" }).createIndex("by_fps", "fps_id")
          d.createObjectStore("stockreg", { keyPath: "key" }).createIndex("by_fps", "fps_id")
          d.createObjectStore("phones", { keyPath: "key" }).createIndex("by_fps", "fps_id")
        }
        if (oldVersion < 3) {
          d.createObjectStore("elsewhere", { keyPath: "key" }).createIndex("by_fps", "fps_id")
          d.createObjectStore("scan", { keyPath: "key" }).createIndex("by_fps", "fps_id")
        }
      },
    })
  }
  return dbp
}

/** For tests: forget the open connection. */
export function _resetForTests() { dbp = null }

export const monthKey = (fps: string, month: number, year: number) =>
  `${fps}|${year}|${String(month).padStart(2, "0")}`
const rcKey = (fps: string, rc: string, month: number, year: number) => `${monthKey(fps, month, year)}|${rc}`
const phoneKey = (fps: string, rc: string) => `${fps}|${rc}`

export const store = {
  getDealer: async (fps: string) => (await db()).get("dealers", fps),
  putDealer: async (d: Dealer) => { await (await db()).put("dealers", d) },

  getTx: async (fps: string, m: number, y: number) => (await db()).get("tx", monthKey(fps, m, y)),
  putTx: async (fps: string, m: number, y: number, rows: TxRow[], fetched_at = new Date().toISOString()) => {
    await (await db()).put("tx", { key: monthKey(fps, m, y), fps_id: fps, month: m, year: y, rows, fetched_at })
  },
  listTx: async (fps: string) => (await db()).getAllFromIndex("tx", "by_fps", fps),

  getSummary: async (fps: string, m: number, y: number) => (await db()).get("summary", monthKey(fps, m, y)),
  putSummary: async (fps: string, m: number, y: number, s: MonthSummary) => {
    await (await db()).put("summary", { ...s, key: monthKey(fps, m, y), fps_id: fps, fetched_at: new Date().toISOString() })
  },

  getMaster: async (fps: string) => (await db()).get("master", fps),
  putMaster: async (m: Master) => { await (await db()).put("master", m) },
  deleteMaster: async (fps: string) => { await (await db()).delete("master", fps) },

  getStock: async (fps: string, m: number, y: number) => (await db()).get("stock", monthKey(fps, m, y)),
  putStock: async (s: StockInput) => {
    await (await db()).put("stock", { ...s, key: monthKey(s.fps_id, s.month, s.year), updated_at: new Date().toISOString() })
  },

  getRc: async (fps: string, rc: string, m: number, y: number) => (await db()).get("rcinfo", rcKey(fps, rc, m, y)),
  putRc: async (fps: string, d: RcDetails) => {
    await (await db()).put("rcinfo", { ...d, key: rcKey(fps, d.rc_number, d.month, d.year), fps_id: fps })
  },
  listRc: async (fps: string) => (await db()).getAllFromIndex("rcinfo", "by_fps", fps),

  getStockReg: async (fps: string, m: number, y: number) => (await db()).get("stockreg", monthKey(fps, m, y)),
  putStockReg: async (r: StockRegister) => {
    await (await db()).put("stockreg", { ...r, key: monthKey(r.fps_id, r.month, r.year) })
  },

  getPhone: async (fps: string, rc: string) => (await db()).get("phones", phoneKey(fps, rc)),
  listPhones: async (fps: string) => (await db()).getAllFromIndex("phones", "by_fps", fps),
  putPhone: async (fps: string, rc: string, phone: string, name: string, source: PhoneRow["source"]) => {
    await (await db()).put("phones", { key: phoneKey(fps, rc), fps_id: fps, rc_number: rc, phone, name, source, updated_at: new Date().toISOString() })
  },
  deletePhone: async (fps: string, rc: string) => { await (await db()).delete("phones", phoneKey(fps, rc)) },

  listElsewhere: async (fps: string, m: number, y: number) =>
    (await (await db()).getAllFromIndex("elsewhere", "by_fps", fps)).filter(r => r.month === m && r.year === y),
  getElsewhere: async (fps: string, rc: string, m: number, y: number) => (await db()).get("elsewhere", rcKey(fps, rc, m, y)),
  putElsewhere: async (fps: string, rc: string, m: number, y: number, e: Elsewhere) => {
    await (await db()).put("elsewhere", { ...e, key: rcKey(fps, rc, m, y), fps_id: fps, month: m, year: y, rc_number: rc, updated_at: new Date().toISOString() })
  },
  deleteElsewhere: async (fps: string, rc: string, m: number, y: number) => { await (await db()).delete("elsewhere", rcKey(fps, rc, m, y)) },

  getScan: async (fps: string, m: number, y: number) => (await db()).get("scan", monthKey(fps, m, y)),
  putScan: async (s: Omit<ScanState, "key" | "updated_at">) => {
    await (await db()).put("scan", { ...s, key: monthKey(s.fps_id, s.month, s.year), updated_at: new Date().toISOString() })
  },

  /** Delete everything saved for one shop, in one transaction. */
  async clearShop(fps: string) {
    const d = await db()
    const t = d.transaction([...ALL], "readwrite")
    await t.objectStore("dealers").delete(fps)
    await t.objectStore("master").delete(fps)
    for (const name of BY_FPS) {
      const s = t.objectStore(name)
      for (const k of await s.index("by_fps").getAllKeys(fps)) await s.delete(k)
    }
    await t.done
  },

  async clearAll() {
    const d = await db()
    const t = d.transaction([...ALL], "readwrite")
    await Promise.all(ALL.map(n => t.objectStore(n).clear()))
    await t.done
  },

  async counts() {
    const d = await db()
    const shops = await d.count("dealers")
    let transactions = 0
    for (const m of await d.getAll("tx")) for (const r of m.rows) transactions += r.txns?.length ?? 1
    return { shops, transactions }
  },
}
