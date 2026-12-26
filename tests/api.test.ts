import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { IDBFactory } from "fake-indexeddb"
import * as api from "@/lib/api"
import { makeDemoPortal, demoCaptchaAnswer } from "@/lib/demo"
import { APP_USER_AGENT, setPortalForTests, type Portal } from "@/lib/portal"
import { forgetShop, getHomeRoute, getLastRoute, saveLastRoute, setBaakiBase } from "@/lib/prefs"
import { _resetForTests, store } from "@/lib/store"
import * as plan from "@/lib/plan"
import { _resetScan, startScan } from "@/lib/scan"
import { rcDetailsReply } from "./fixtures/epos"
import { readRcFile } from "@/lib/rcfile"

// Stands in for the Android side, so a test can act as the real app without any network.
const phone = vi.hoisted(() => ({ native: false, http: vi.fn() }))
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => phone.native },
  CapacitorHttp: { post: phone.http, get: phone.http },
}))

const FPS = "122300000001"
const now = new Date()
const M = now.getMonth() + 1, Y = now.getFullYear()
const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
const tx = (rc: string, date: string, wheat = 5, rice = 5, i = 0) => ({
  existing_rc_number: rc, login_time: date, scheme_short_name: "PHH", port_check: "122300000099",
  txn_id: `T${rc}-${date}-${i}`, trans_status: "F", receipt_id: "R1",
  commodities: [{ name: "wheat", qty: wheat }, { name: "rice", qty: rice }],
})

/** Fake portal: the shop is in block 00002; counts every request. */
function fakePortal(rcFor: (m: number, y: number) => unknown[]) {
  const calls: string[] = []
  const p: Portal = {
    async post(path, body) {
      calls.push(path)
      const b = body as Record<string, string>
      if (path.endsWith("/office")) return { data: [{ afso_code: "00001", afso_name_en: "A" }, { afso_code: "00002", afso_name_en: "B" }, { afso_code: "00003" }] }
      if (path.endsWith("/fps")) return { data: b.afsoCode === "00002" ? [{ fps_id: FPS, del_name: "DEMO DEALER", dist_name: "Demo", total_cards: 10, avail_cards: 2, avail_trans: 3, avail_port_cards: 1, avail_port_trans: 1 }] : [] }
      if (path.endsWith("/Rc")) {
        const [y, m] = String(b.date).split("-").map(Number)
        return { data: rcFor(m, y) }
      }
      if (path.endsWith("/SRC_Trans_Int")) return b.captcha === "ok" ? rcDetailsReply : { respcode: 401, respmsg: "Invalid Captcha" }
      throw new Error("unexpected " + path)
    },
    async get(path) {
      calls.push(path)
      return { image: "/9j/xx", salt: "salt-1" }
    },
  }
  return { p, calls }
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  _resetForTests()
  api._resetSession()
  _resetScan()
  localStorage.clear()
})
afterEach(() => setPortalForTests(null))

describe("on-phone api", () => {
  it("identifies honestly to the portal (review #4)", () => {
    expect(APP_USER_AGENT).toMatch(/^DealerHisab\//)
    expect(APP_USER_AGENT).not.toMatch(/Mozilla|Chrome|Windows/)
  })

  it("finds a shop block by block, stops when found, and saves the portal's numbers", async () => {
    const { p, calls } = fakePortal(() => [])
    setPortalForTests(p)
    const d = await api.discoverDealer(FPS)
    expect(d).toMatchObject({ afso_code: "00002", del_name: "DEMO DEALER", total_cards: 10 })
    expect(calls.filter(c => c.endsWith("/fps")).length).toBeLessThanOrEqual(3) // never asked for block 3
    expect(await store.getSummary(FPS, M, Y)).toMatchObject({ avail_cards: 2, avail_trans: 3 })
    expect(calls).not.toContain("/api/fps/entitlement")
  })

  it("asks for today's date for this month, like the ePoS site", async () => {
    const dates: string[] = []
    const { p } = fakePortal(() => [])
    const post = p.post
    p.post = async (path, body) => { if (path.endsWith("/Rc")) dates.push(String(body.date)); return post(path, body) }
    setPortalForTests(p)
    await api.ensureTx(FPS, M, Y)
    expect(dates).toEqual([ymd(Y, M, now.getDate())])
  })

  describe("ePoS's block and shop lists are some days old", () => {
    // As seen on 25 Dec 2026: transactions are live, the lists only go up to 23 Dec.
    const BLOCK = "00002"
    function latePortal(ready = "2026-12-23") {
      const asked: string[] = []
      const p: Portal = {
        async post(path, body) {
          const b = body as Record<string, string>
          asked.push(`${path.split("/").pop()} ${b.date}${b.fpsId && b.fpsId !== FPS ? " " + b.fpsId : ""}`)
          const late = b.date > ready
          if (path.endsWith("/office")) return late ? { message: "No data available", status: 204 } : { data: [{ afso_code: BLOCK }] }
          if (path.endsWith("/fps")) return { data: [
            { fps_id: FPS, del_name: "DEMO DEALER", total_cards: 10, avail_cards: late ? 0 : 2, avail_trans: late ? 0 : 2, avail_port_cards: 0, avail_port_trans: 0 },
            { fps_id: "S1", avail_trans: late ? 0 : 4, avail_port_trans: late ? 0 : 1 },
          ] }
          if (b.fpsId === "S1") return { data: [tx("2", "2026-12-24")] }
          return { data: b.date.startsWith("2026-12") ? [tx("1", "2026-12-05"), tx("5", "2026-12-06"), tx("6", "2026-12-25")] : ["1", "2", "3"].map(c => tx(c, "2026-11-05")) }
        },
        async get() { throw new Error("no") },
      }
      setPortalForTests(p)
      return asked
    }
    beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 25, 12) }) })
    afterEach(() => { vi.useRealTimers() })

    it("still finds a new shop, and shows the last real numbers with their date", async () => {
      const asked = latePortal()
      expect(await api.discoverDealer(FPS)).toMatchObject({ fps_id: FPS, afso_code: BLOCK, total_cards: 10 })
      expect(asked).toEqual(["office 2026-12-25", "office 2026-12-24", "office 2026-12-23", "fps 2026-12-23"])
      const s = await api.fetchStats(FPS, 12, 2026)
      expect(s).toMatchObject({ mila_cards: 3, own_collected: 2, baaki_registered: 8, portal: { avail_cards: 2, as_of: "2026-12-23" } })
      // Refresh asks from today again, then uses the newest day with numbers
      asked.length = 0
      await api.refreshMonth(FPS, 12, 2026)
      expect(asked.filter(a => a.startsWith("fps"))).toEqual(["fps 2026-12-25", "fps 2026-12-24", "fps 2026-12-23"])
    })

    it("the other-shop check does not skip every shop", async () => {
      const asked = latePortal()
      expect(await startScan(FPS, 12, 2026)).toMatchObject({ total: 1, done: 1, found: 1 })
      expect(asked).toContain("Rc 2026-12-25 S1")   // transactions are still asked for today
      expect((await api.fetchPendingList(FPS, 12, 2026)).elsewhere.map(x => x.rc_number)).toEqual(["2"])
    })

    it("finds a shop early in January, when the newest list is from December", async () => {
      vi.setSystemTime(new Date(2027, 0, 1, 9))
      const asked = latePortal("2026-12-30")
      expect(await api.discoverDealer(FPS)).toMatchObject({ fps_id: FPS })
      expect(asked).toEqual(["office 2027-01-01", "office 2026-12-31", "office 2026-12-30", "fps 2026-12-30"])
    })
  })

  it("Mila counts cards, keeps every visit, and the Baaki count matches the list", async () => {
    const { p, calls } = fakePortal((m, y) => (m === M && y === Y)
      ? [tx("1", ymd(y, m, 2), 5, 0, 1), tx("1", ymd(y, m, 4), 0, 7, 2), tx("V", ymd(y, m, 3))]
      : ["1", "2", "3"].map(c => tx(c, ymd(y, m, 5))))
    setPortalForTests(p)
    await api.discoverDealer(FPS)
    const before = calls.length
    await Promise.all([api.fetchStats(FPS, M, Y), api.fetchDayWise(FPS, M, Y), api.fetchSchemeSplit(FPS, M, Y), api.fetchDistributed(FPS, M, Y), api.fetchPendingList(FPS, M, Y)])
    expect(calls.slice(before).filter(c => c.endsWith("/Rc"))).toHaveLength(4) // this month + 3 previous, once each

    const s = await api.fetchStats(FPS, M, Y)
    expect(s).toMatchObject({ registered: 10, mila_cards: 2, mila_txns: 3, repeat_cards: 1, base: "3", base_total: 3, baaki: 2, own_collected: 1, baaki_registered: 9 })
    const list = await api.fetchPendingList(FPS, M, Y)
    expect(list.pending.map(r => r.rc_number)).toEqual(["2", "3"])
    const one = (await api.fetchDistributed(FPS, M, Y)).find(r => r.card_number === "1")!
    expect(one.txns).toHaveLength(2)
    expect([one.wheat, one.rice]).toEqual([5, 7])
  })

  it("reuses a month within the session until Refresh", async () => {
    const { p, calls } = fakePortal((m, y) => [tx("1", ymd(y, m, 1))])
    setPortalForTests(p)
    await api.ensureTx(FPS, M, Y)
    await api.ensureTx(FPS, M, Y)
    expect(calls.filter(c => c.endsWith("/Rc"))).toHaveLength(1)
    await api.refreshMonth(FPS, M, Y)
    expect(calls.filter(c => c.endsWith("/Rc"))).toHaveLength(2)
  })

  it("6-month base and registered-list base", async () => {
    const { p } = fakePortal((m, y) => (m === M && y === Y) ? [] : [tx(String(m).padStart(2, "0"), ymd(y, m, 5))])
    setPortalForTests(p)
    setBaakiBase("6")
    expect((await api.fetchPendingList(FPS, M, Y)).base_total).toBe(6)
    setBaakiBase("registered")
    const none = await api.fetchPendingList(FPS, M, Y)
    expect(none).toMatchObject({ list_available: false, pending: [] })
    await api.uploadMaster(FPS, new File(["rc_number,name,mobile\nA1,Ram,9876500001\nA2,Sita,\n"], "list.csv"))
    const withList = await api.fetchPendingList(FPS, M, Y)
    expect(withList.pending).toEqual([
      { rc_number: "A1", scheme: "", member_name: "Ram", phone: "9876500001" },
      { rc_number: "A2", scheme: "", member_name: "Sita" },
    ])
  })

  it("a forced refresh that returns nothing keeps saved data (review #10)", async () => {
    let rows: unknown[] = [tx("1", ymd(Y, M, 1)), tx("2", ymd(Y, M, 2))]
    const { p } = fakePortal(() => rows)
    setPortalForTests(p)
    expect(await api.refreshMonth(FPS, M, Y)).toBe(2)
    rows = []
    expect(await api.refreshMonth(FPS, M, Y)).toBe(2)
    expect((await store.getTx(FPS, M, Y))?.rows).toHaveLength(2)
  })

  it("ePoS down: shows saved data marked as saved, or says nothing is saved", async () => {
    const { p } = fakePortal(() => [tx("1", ymd(Y, M, 1))])
    setPortalForTests(p)
    await api.refreshMonth(FPS, M, Y)
    setPortalForTests({ ...p, post: async () => { throw new Error("offline") } })
    const d = await api.loadMonth(FPS, M, Y, "force")
    expect(d.rows).toHaveLength(1)
    expect(d.freshness.status).toBe("saved")
    await expect(api.loadMonth(FPS, M === 1 ? 12 : M - 1, M === 1 ? Y - 1 : Y)).rejects.toBeInstanceOf(api.PortalDownError)
  })

  it("opening a saved month: the saved copy at once, the new one after it is fetched", async () => {
    let rows = [tx("1", ymd(Y, M, 1))]
    const { p, calls } = fakePortal((m) => (m === M ? rows : []))
    setPortalForTests(p)
    expect(await api.openSavedMonth(FPS, M, Y)).toBe(false)   // nothing saved yet: the screen has to wait for ePoS
    await api.refreshMonth(FPS, M, Y)

    api._resetSession()   // the app was closed and opened again
    rows = [tx("1", ymd(Y, M, 1)), tx("2", ymd(Y, M, 1))]
    calls.length = 0
    expect(await api.openSavedMonth(FPS, M, Y)).toBe(true)
    const old = await api.fetchStats(FPS, M, Y, true)
    expect([old.mila_cards, old.freshness.status]).toEqual([1, "updating"])
    expect(calls).toEqual([])   // no waiting for ePoS

    await api.refreshMonth(FPS, M, Y)
    const now = await api.fetchStats(FPS, M, Y, true)
    expect([now.mila_cards, now.freshness.status]).toEqual([2, "fresh"])
    expect(await api.openSavedMonth(FPS, M, Y)).toBe(false)   // already up to date
  })

  it("opening a saved month while ePoS is down: the saved copy stays, marked as saved", async () => {
    const { p } = fakePortal(() => [tx("1", ymd(Y, M, 1))])
    setPortalForTests(p)
    await api.refreshMonth(FPS, M, Y)
    api._resetSession()
    setPortalForTests({ ...p, post: async () => { throw new Error("offline") } })
    expect(await api.openSavedMonth(FPS, M, Y)).toBe(true)
    await api.refreshMonth(FPS, M, Y)
    const s = await api.fetchStats(FPS, M, Y, true)
    expect([s.mila_cards, s.freshness.status]).toEqual([1, "saved"])
  })

  it("RC details need the typed captcha, then are saved with the mobile number", async () => {
    const { p } = fakePortal(() => [])
    setPortalForTests(p)
    await api.discoverDealer(FPS)
    const c = await api.getCaptcha(FPS)
    expect(c.image).toMatch(/^data:image\/jpeg;base64,/)
    await expect(api.fetchRcDetails(FPS, "100000000002", 12, 2026, "bad", c.salt)).rejects.toThrow("Invalid Captcha")
    const d = await api.fetchRcDetails(FPS, "100000000002", 12, 2026, "ok", c.salt)
    expect(d.members[0].name).toBe("DEMO HEAD")
    expect(await api.getSavedRc(FPS, "100000000002", 12, 2026)).toBeTruthy()
    expect(await api.getPhone(FPS, "100000000002")).toBe("9876500000")
    // a number the dealer typed is never overwritten by the portal's
    await api.savePhone(FPS, "100000000002", "98765 11111")
    await api.fetchRcDetails(FPS, "100000000002", 12, 2026, "ok", c.salt)
    expect(await api.getPhone(FPS, "100000000002")).toBe("9876511111")
    await expect(api.savePhone(FPS, "1", "123")).rejects.toThrow()
  })

  it("demo portal: captcha, RC details and stock register work end to end", async () => {
    setPortalForTests(makeDemoPortal(FPS))
    await api.discoverDealer(FPS)
    const rows = await api.ensureTx(FPS, M, Y)
    expect(rows.length).toBeGreaterThan(0)
    const c = await api.getCaptcha(FPS)
    const d = await api.fetchRcDetails(FPS, rows.find(r => r.card_number.startsWith("9"))!.card_number, M, Y, demoCaptchaAnswer(c.salt), c.salt)
    expect(d.members.length).toBeGreaterThan(0)
    const c2 = await api.getCaptcha(FPS)
    const reg = await api.fetchStockRegister(FPS, M, Y, demoCaptchaAnswer(c2.salt), c2.salt)
    expect(reg.lines.length).toBe(3)
    expect(await api.getSavedStockRegister(FPS, M, Y)).toBeTruthy()
  })

  it("other-shop check: finds Baaki cards at other shops in the block, then only re-reads changed shops", async () => {
    // our shop: last months cards 1..4; this month only card 1 came
    let counts: Record<string, number> = { S1: 5, S2: 7, S3: 0 }
    const otherRows: Record<string, unknown[]> = {
      S1: [tx("2", ymd(Y, M, 3)), tx("X", ymd(Y, M, 3))],
      S2: [tx("Z", ymd(Y, M, 4))],
    }
    const calls: string[] = []
    const p: Portal = {
      async post(path, body) {
        const b = body as Record<string, string>
        if (path.endsWith("/office")) return { data: [{ afso_code: "00002" }] }
        if (path.endsWith("/fps")) return { data: [
          { fps_id: FPS, del_name: "DEMO DEALER", total_cards: 10, avail_trans: 1 },
          ...Object.entries(counts).map(([f, n]) => ({ fps_id: f, avail_trans: n })),
        ] }
        if (path.endsWith("/Rc")) {
          calls.push(b.fpsId)
          if (b.fpsId === FPS) {
            const [y, m] = String(b.date).split("-").map(Number)
            return { data: m === M && y === Y ? [tx("1", ymd(y, m, 2))] : ["1", "2", "3", "4"].map(c => tx(c, ymd(y, m, 5))) }
          }
          return { data: otherRows[b.fpsId] ?? [] }
        }
        throw new Error("unexpected " + path)
      },
      async get() { throw new Error("no") },
    }
    setPortalForTests(p)
    const r1 = await startScan(FPS, M, Y)
    expect(r1).toMatchObject({ total: 2, done: 2, found: 1 })   // S3 has no transactions: skipped
    let list = await api.fetchPendingList(FPS, M, Y)
    expect(list.pending.map(x => x.rc_number)).toEqual(["3", "4"])
    expect(list.elsewhere).toEqual([expect.objectContaining({ rc_number: "2", elsewhere: expect.objectContaining({ other_fps: "S1", source: "scan", wheat: 5 }) })])
    expect((await api.fetchStats(FPS, M, Y))).toMatchObject({ baaki: 2, elsewhere: 1, checked: true })

    // next time: only S2 has new transactions, and card 3 is there now
    calls.length = 0
    counts = { ...counts, S2: 8 }
    otherRows.S2 = [tx("Z", ymd(Y, M, 4)), tx("3", ymd(Y, M, 9))]
    const r2 = await startScan(FPS, M, Y)
    expect(calls.filter(c => c !== FPS)).toEqual(["S2"])
    expect(r2.found).toBe(1)
    list = await api.fetchPendingList(FPS, M, Y)
    expect(list.pending.map(x => x.rc_number)).toEqual(["4"])
  })

  it("other-shop check: 'taken nowhere' only when every shop was read; the next press reads the ones that failed", async () => {
    let broken = true
    const read: string[] = []
    const p: Portal = {
      async post(path, body) {
        const b = body as Record<string, string>
        if (path.endsWith("/office")) return { data: [{ afso_code: "00002" }] }
        if (path.endsWith("/fps")) return { data: [
          { fps_id: FPS, del_name: "DEMO DEALER", total_cards: 10, avail_trans: 1 },
          { fps_id: "S1", avail_trans: 5, avail_port_trans: 5 }, { fps_id: "S2", avail_trans: 7, avail_port_trans: 7 },
        ] }
        if (b.fpsId === FPS) {
          const [y, m] = String(b.date).split("-").map(Number)
          return { data: m === M && y === Y ? [tx("1", ymd(y, m, 2))] : ["1", "2", "3"].map(c => tx(c, ymd(y, m, 5))) }
        }
        read.push(b.fpsId)
        if (b.fpsId === "S2" && broken) throw new Error("ePoS is slow")
        return { data: b.fpsId === "S2" ? [tx("3", ymd(Y, M, 9))] : [] }
      },
      async get() { throw new Error("no") },
    }
    setPortalForTests(p)
    expect((await api.fetchPendingList(FPS, M, Y)).checked).toBe(false)
    expect(await startScan(FPS, M, Y)).toMatchObject({ done: 2, failed: 1, found: 0, finished_at: null })
    expect(await api.fetchPendingList(FPS, M, Y)).toMatchObject({ checked: false, elsewhere: [] })

    broken = false
    read.length = 0
    expect(await startScan(FPS, M, Y)).toMatchObject({ failed: 0, found: 1, finished_at: expect.any(String) })
    expect(read).toEqual(["S2"])
    const list = await api.fetchPendingList(FPS, M, Y)
    expect(list.checked).toBe(true)
    expect([list.pending, list.elsewhere].map(l => l.map(x => x.rc_number))).toEqual([["2"], ["3"]])
  })

  it("charts: cards (not receipts) per day, and a month ePoS did not give is not shown as 0", async () => {
    const { p } = fakePortal((m, y) => {
      if (m === M && y === Y) return [tx("1", ymd(y, m, 1), 5, 0, 1), tx("1", ymd(y, m, 1), 0, 5, 2), tx("2", ymd(y, m, 1)), tx("1", ymd(y, m, 2), 0, 1, 3)]
      if (m === (M + 9) % 12 + 1) throw new Error("ePoS is slow")   // 2 months ago
      return [tx("1", ymd(y, m, 5)), tx("2", ymd(y, m, 5))]
    })
    setPortalForTests(p)
    expect((await api.fetchDayWise(FPS, M, Y)).data).toEqual([{ date: ymd(Y, M, 1), count: 2 }, { date: ymd(Y, M, 2), count: 1 }])
    expect((await api.fetchTrends(FPS, 4, M, Y)).trends.map(t => t.distributed)).toEqual([2, null, 2, 2])
  })

  it("Settings: different cards of the last 3 or 6 months, never the same card under two numbers", async () => {
    const old = (n: number) => `102300000000000000${String(n).padStart(2, "0")}`, neu = (n: number) => `1019000000${String(n).padStart(2, "0")}`
    const { p } = fakePortal((m, y) => {
      if (m === 12) return [tx(neu(1), ymd(y, m, 5)), tx(neu(2), ymd(y, m, 5))]
      if (m >= 9) return [tx(old(1), ymd(y, m, 5)), tx(old(m), ymd(y, m, 5))]
      return [tx(old(50 + m), ymd(y, m, 5))]
    })
    setPortalForTests(p)
    await api.discoverDealer(FPS)
    expect(await api.fetchUniqueCards(FPS, 12, 2025, 3)).toEqual({ cards: 4, months: [9, 10, 11].map(month => ({ month, year: 2025 })) })
    expect((await api.fetchUniqueCards(FPS, 12, 2025, 6)).cards).toBe(7)
    // December has new numbers: October and November would count the same cards again
    expect(await api.fetchUniqueCards(FPS, 1, 2026, 3)).toEqual({ cards: 2, months: [{ month: 12, year: 2025 }] })
  })

  it("other-shop check: does nothing when the paid flag is off", async () => {
    const { p, calls } = fakePortal(() => [tx("1", ymd(Y, M, 2))])
    setPortalForTests(p)
    const flag = vi.spyOn(plan, "isPaid").mockReturnValue(false)
    try {
      expect(await startScan(FPS, M, Y)).toMatchObject({ running: false, total: 0, found: 0, finished_at: null })
      expect(calls).toEqual([])
    } finally { flag.mockRestore() }
    expect(plan.isPaid()).toBe(true)
  })

  it("manual mark: one card to 'other shop', undo, and RC details overrule it", async () => {
    const { p } = fakePortal((m, y) => (m === M && y === Y) ? [] : [tx("100000000002", ymd(y, m, 5)), tx("7", ymd(y, m, 5))])
    setPortalForTests(p)
    await api.markElsewhere(FPS, "7", M, Y)
    let list = await api.fetchPendingList(FPS, M, Y)
    expect(list.elsewhere.map(x => [x.rc_number, x.elsewhere?.source])).toEqual([["7", "manual"]])
    await api.unmarkElsewhere(FPS, "7", M, Y)
    expect((await api.fetchPendingList(FPS, M, Y)).elsewhere).toEqual([])

    // RC details show a collection at another shop, with ration still left → Adhura (other shop)
    await store.putRc(FPS, { rc_number: "100000000002", month: M, year: Y, scheme: "PHH", fps_id: FPS, members: [],
      entitlement: [{ item: "Wheat", unit: "Kg", allocated: 10, left: 5 }],
      auths: [], txns: [{ date: "05-12-2026", member: "", type: "Bio", fps: "122300000055", items: [{ name: "Wheat", qty: 5 }] }],
      fetched_at: "" })
    list = await api.fetchPendingList(FPS, M, Y)
    expect(list.elsewhere).toEqual([expect.objectContaining({ rc_number: "100000000002", partial: true, elsewhere: expect.objectContaining({ other_fps: "122300000055", source: "details", wheat: 5 }) })])

    // marked by hand, but RC details show nothing taken anywhere → back in Baaki with a warning
    await api.markElsewhere(FPS, "7", M, Y)
    await store.putRc(FPS, { rc_number: "7", month: M, year: Y, scheme: "PHH", fps_id: FPS, members: [],
      entitlement: [{ item: "Wheat", unit: "Kg", allocated: 10, left: 10 }], auths: [], txns: [], fetched_at: "" })
    list = await api.fetchPendingList(FPS, M, Y)
    expect(list.pending.find(x => x.rc_number === "7")).toMatchObject({ manual_conflict: true })
  })

  it("demo portal: the other-shop check finds some cards", async () => {
    setPortalForTests(makeDemoPortal(FPS))
    const before = (await api.fetchPendingList(FPS, M, Y)).pending.length
    const r = await startScan(FPS, M, Y)
    expect(r.total).toBe(12)
    const after = await api.fetchPendingList(FPS, M, Y)
    expect(after.elsewhere.length).toBe(r.found)
    expect(after.pending.length).toBe(before - r.found)
  }, 20_000)

  it("new card numbers on ePoS: Baaki says it can't be matched instead of a wrong count", async () => {
    const { p } = fakePortal((m, y) => (m === M && y === Y)
      ? [tx("101000000001", ymd(y, m, 2))]
      : [tx("10210000000000000001", ymd(y, m, 5)), tx("10210000000000000002", ymd(y, m, 5))])
    setPortalForTests(p)
    expect(await api.fetchPendingList(FPS, M, Y)).toMatchObject({ list_available: false, old_numbers: 3, pending: [] })
    expect(await api.fetchStats(FPS, M, Y)).toMatchObject({ mila_cards: 1, list_available: false, baaki: 0, baaki_registered: 9 })
    // an uploaded list with old numbers is no use either; one with new numbers works
    setBaakiBase("registered")
    await api.uploadMaster(FPS, new File(["rc_number\n10210000000000000001\n"], "old.csv"))
    expect(await api.fetchPendingList(FPS, M, Y)).toMatchObject({ list_available: false, old_numbers: 1 })
    await api.clearShop(FPS)
    await api.uploadMaster(FPS, new File(["rc_number\n101000000001\n101000000002\n"], "new.csv"))
    const list = await api.fetchPendingList(FPS, M, Y)
    expect(list).toMatchObject({ list_available: true, base_total: 2 })
    expect(list.pending.map(x => x.rc_number)).toEqual(["101000000002"])
  })

  it("uploaded RC list: Baaki works while older months have old numbers, and add / replace / remove", async () => {
    const rc = (n: number) => `10190000000${n}`
    const { p } = fakePortal((m, y) => (m === M && y === Y)
      ? [tx(rc(1), ymd(y, m, 2)), tx(rc(9), ymd(y, m, 2))]
      : [tx("10210000000000000001", ymd(y, m, 5))])
    setPortalForTests(p)
    const upload = async (n: number[], mode: "add" | "replace") => api.saveRcList(FPS, await readRcFile(new Blob([n.map(rc).join("\n")])), mode)
    const pending = async () => (await api.fetchPendingList(FPS, M, Y)).pending.map(x => x.rc_number)

    expect(await upload([1, 2, 3], "add")).toMatchObject({ added: 3, total: 3 })
    const list = await api.fetchPendingList(FPS, M, Y)
    expect(list).toMatchObject({ list_available: true, source: "3", old_numbers: 3, list_used: 3, base_total: 3, came: 1, distributed: 2 })
    expect(list.pending.map(x => x.rc_number)).toEqual([rc(2), rc(3)])
    expect(await api.fetchStats(FPS, M, Y)).toMatchObject({ list_available: true, base_total: 3, baaki: 2, list_used: 3 })

    // a card that came but is missing from the list can be added; Baaki stays the same
    expect(list.not_listed.map(x => x.rc_number)).toEqual([rc(9)])
    await api.addToRcList(FPS, list.not_listed)
    expect(await api.fetchPendingList(FPS, M, Y)).toMatchObject({ base_total: 4, came: 2, not_listed: [] })
    expect(await pending()).toEqual([rc(2), rc(3)])

    await upload([4], "add")
    expect(await pending()).toEqual([rc(2), rc(3), rc(4)])
    await upload([1, 5], "replace")
    expect(await pending()).toEqual([rc(5)])
    await api.removeRcList(FPS)
    expect(await api.fetchPendingList(FPS, M, Y)).toMatchObject({ list_available: false, old_numbers: 3, not_listed: [] })
  })

  it("other-shop check: also finds a regular visitor who collected at their own home shop", async () => {
    const rc = (n: number) => `10190000000${n}`
    const read: string[] = []
    const p: Portal = {
      async post(path, body) {
        const b = body as Record<string, string>
        if (path.endsWith("/office")) return { data: [{ afso_code: "00002" }] }
        if (path.endsWith("/fps")) return { data: [
          { fps_id: FPS, del_name: "DEMO DEALER", total_cards: 10, avail_trans: 1, avail_port_trans: 0 },
          { fps_id: "HOME", avail_trans: 6, avail_port_trans: 0 },     // no portability there
          { fps_id: "PORT", avail_trans: 6, avail_port_trans: 2 },
          { fps_id: "SHUT", avail_trans: 0, avail_port_trans: 0 },
        ] }
        if (b.fpsId !== FPS) read.push(b.fpsId)
        if (b.fpsId === "HOME") return { data: [{ ...tx(rc(3), ymd(Y, M, 3)), port_check: "Self" }, tx(rc(7), ymd(Y, M, 3))] }
        if (b.fpsId === "PORT") return { data: [tx(rc(4), ymd(Y, M, 4))] }
        const [y, m] = String(b.date).split("-").map(Number)
        return { data: [1, 2].map(n => tx(rc(n), ymd(y, m, 5))) }
      },
      async get() { throw new Error("no") },
    }
    setPortalForTests(p)
    await store.putElsewhere(FPS, "none", M, Y, { other_fps: "", date: "", wheat: 0, rice: 0, source: "manual" })
    await api.saveRcList(FPS, { rows: [], duplicates: 0, bad: [] }, "add")
    await startScan(FPS, M, Y)
    expect(read).toEqual([])                                            // nobody in Baaki: nothing to look for

    await api.saveRcList(FPS, await readRcFile(new Blob([[1, 2, 3, 4, 5].map(rc).join("\n")])), "add")
    expect(await startScan(FPS, M, Y)).toMatchObject({ total: 2, done: 2, found: 2 })
    expect(read.sort()).toEqual(["HOME", "PORT"])
    const list = await api.fetchPendingList(FPS, M, Y)
    expect(list.elsewhere.map(x => [x.rc_number, x.elsewhere?.other_fps])).toEqual([[rc(3), "HOME"], [rc(4), "PORT"]])
    expect(list.pending.map(x => x.rc_number)).toEqual([rc(5)])
    expect(list.came + list.elsewhere.length + list.pending.length).toBe(list.base_total)
    // other people's cards are not kept
    expect((await store.listElsewhere(FPS, M, Y)).map(x => x.rc_number)).not.toContain(rc(7))
    // nothing new at any shop: nothing is read again
    read.length = 0
    await startScan(FPS, M, Y)
    expect(read).toEqual([])

    // An older version's check skipped shops without portability: not "taken nowhere" yet, and read again
    const st = (await store.getScan(FPS, M, Y))!
    await store.putScan({ ...st, all: undefined, finished_at: "2026-12-20T10:00:00Z" })
    expect((await api.fetchPendingList(FPS, M, Y)).checked).toBe(false)
    await startScan(FPS, M, Y)
    expect(read.sort()).toEqual(["HOME", "PORT"])
    expect((await api.fetchPendingList(FPS, M, Y)).checked).toBe(true)
  })

  it("reopens on the dashboard when an older version last showed the separate Baaki screen", () => {
    localStorage.setItem("dealerhisab_last_route", "/dashboard/pending/?fps=122300000001&m=11&y=2026")
    expect(getLastRoute()).toBe("/dashboard/?fps=122300000001&m=11&y=2026")
    expect(getHomeRoute()).toBe("/dashboard/?fps=122300000001")
  })

  it("opened fresh: the shop's dashboard, never Settings; the FPS ID page only without a shop", () => {
    localStorage.clear()
    expect(getHomeRoute()).toBeNull()
    saveLastRoute("/dashboard/", "?fps=122300000001&m=11&y=2026")
    saveLastRoute("/settings/", "?fps=122300000001")
    expect(getLastRoute()).toBe("/settings/?fps=122300000001")      // back from recent apps
    expect(getHomeRoute()).toBe("/dashboard/?fps=122300000001")     // opened fresh
    saveLastRoute("/", "")                                          // left the app on the FPS ID page
    expect(getHomeRoute()).toBe("/dashboard/?fps=122300000001")
    forgetShop()                                                    // deleted the shop's data
    expect(getHomeRoute()).toBeNull()
  })

  it("DEMO shop: made-up data even inside the Android app, never the real portal", async () => {
    setPortalForTests(null)
    phone.native = true
    phone.http.mockRejectedValue(new Error("real portal was called"))
    try {
      expect(await api.discoverDealer("DEMO")).toMatchObject({ fps_id: "DEMO", del_name: "DEMO DEALER" })
      const list = await api.fetchPendingList("DEMO", M, Y)
      expect(list.pending.length).toBeGreaterThan(0)
      expect((await startScan("DEMO", M, Y)).total).toBe(12)
      expect(phone.http).not.toHaveBeenCalled()
      // any other shop still goes to the real portal
      await api.discoverDealer(FPS).catch(() => null)
      expect(phone.http).toHaveBeenCalled()
    } finally { phone.native = false; phone.http.mockReset() }
  }, 20_000)

  it("saves stock and clears one shop", async () => {
    const { p } = fakePortal(() => [])
    setPortalForTests(p)
    await api.discoverDealer(FPS)
    await api.saveStock({ fps_id: FPS, month: M, year: Y, wheat_allocated: 100, wheat_distributed: 40.5, rice_allocated: 0, rice_distributed: 0, notes: "" })
    expect((await api.fetchStock(FPS, M, Y)).wheat_balance).toBe(59.5)
    await api.clearShop(FPS)
    expect(await store.getDealer(FPS)).toBeUndefined()
    expect((await api.fetchStock(FPS, M, Y)).has_data).toBe(false)
  })

  it("merges uploads (review #3) and rejects other file types", async () => {
    const first = new File(["rc_number,scheme,member_name\nA1,PHH,Ram\nA2,PHH,Sita\n"], "list.csv")
    expect(await api.uploadMaster(FPS, first)).toMatchObject({ added: 2, total: 2 })
    const second = new File(["RC Number,Name\nA3,Mohan\nA3,Mohan\n"], "more.csv")
    expect(await api.uploadMaster(FPS, second)).toMatchObject({ added: 1, duplicates_in_file: 1, total: 3 })
    await expect(api.uploadMaster(FPS, new File(["x"], "list.xlsx"))).rejects.toThrow(/CSV/)
  })

  it("rejects impossible months", async () => {
    await expect(api.saveStock({ fps_id: FPS, month: 13, year: Y, wheat_allocated: 0, wheat_distributed: 0, rice_allocated: 0, rice_distributed: 0, notes: "" })).rejects.toThrow()
  })
})
