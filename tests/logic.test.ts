import { describe, expect, it } from "vitest"
import { neighboursFirst, parseShopCounts,
  chooseRows, cleanFpsId, daysBack, extractDistCode, groupByCard, hasBalance, isValidFpsId, lastDay, mergeMaster, normalizePhone,
  paginate, parseCaptcha, parseMasterCsv, parseRc, parseRcDetails, parseStockRegister, parseSummary,
  pendingFromHistory, pendingFromMaster, prevMonth, sameNumbering, timeFromTxnId, txnCount,
} from "@/lib/logic"
import type { TxRow } from "@/lib/types"
import { bigRcReply, rcDetailsReply, rcReply, shopListReply, stockReply } from "./fixtures/epos"

const card = (rc: string, scheme = "PHH"): TxRow =>
  ({ card_number: rc, collection_date: "2026-11-01", scheme, txns: [], wheat: 0, rice: 0 })

describe("months and IDs", () => {
  it("steps back across a year", () => expect(prevMonth(1, 2026)).toEqual([12, 2025]))
  it("steps back day by day, and can stop at the 1st", () => {
    expect(daysBack("2027-01-02", 3, false)).toEqual(["2027-01-02", "2027-01-01", "2026-12-31", "2026-12-30"])
    expect(daysBack("2027-01-02", 3, true)).toEqual(["2027-01-02", "2027-01-01"])
  })
  it("knows the last day of February", () => expect(lastDay(2, 2028)).toBe("2028-02-29"))
  it("reads the district from an FPS ID", () => {
    expect(extractDistCode("122300000001")).toBe("223")
    expect(extractDistCode("922300000001")).toBeNull()
    expect(cleanFpsId(" demo ")).toBe("DEMO")
    expect(cleanFpsId("1223-0000 0001")).toBe("122300000001")
    expect(cleanFpsId("DEMO1")).toBe("1")
    expect(isValidFpsId("DEMO")).toBe(true)
    expect(isValidFpsId("12ab")).toBe(false)
  })
})

describe("transactions (data accuracy)", () => {
  it("reads the time out of the txn_id", () => {
    expect(timeFromTxnId("NIC37777870287620261212125556731PDSBR4", "2026-12-12")).toBe("12:55")
    expect(timeFromTxnId("NIC10000000000220261212125556731PDSBR4", "2026-12-12")).toBe("12:55")
    expect(timeFromTxnId("NIC37777870287620261212125556731PDSBR4", "2026-12-13")).toBe("")
    expect(timeFromTxnId("DEMO123", "")).toBe("")
  })

  it("treats the portal's 204 reply as no rows", () => expect(parseRc({ status: 204 })).toEqual([]))

  it("keeps every field of a transaction", () => {
    const raw = parseRc(rcReply)
    expect(raw).toHaveLength(6)
    expect(raw[4]).toMatchObject({ card: "100000000004", scheme: "AAY", txn: { auth: "I", wheat: 4, rice: 6, time: "16:05", date: "2026-12-06" } })
    expect(raw[0].txn).toMatchObject({ receipt_id: "R101500", linked_fps: "122300000077" })
  })

  it("one row per card, but keeps both visits of a card that came twice", () => {
    const rows = groupByCard(parseRc(rcReply), 12, 2026)
    expect(rows).toHaveLength(5)
    expect(txnCount(rows)).toBe(6)
    const twice = rows.find(r => r.card_number === "100000000002")!
    expect(twice.txns.map(t => [t.date, t.time, t.wheat, t.rice])).toEqual([
      ["2026-12-12", "12:55", 12, 0],
      ["2026-12-14", "09:30", 0, 18],
    ])
    expect([twice.wheat, twice.rice]).toEqual([12, 18])
    expect(twice.collection_date).toBe("2026-12-12 12:55")
  })

  it("311 transactions → 310 Mila cards, matching the portal's own numbers", () => {
    const rows = groupByCard(parseRc(bigRcReply()), 12, 2026)
    const s = parseSummary(shopListReply.data[0])!
    expect(rows.length).toBe(s.avail_cards)
    expect(txnCount(rows)).toBe(s.avail_trans)
  })

  it("does not count the same txn_id twice, and drops other months", () => {
    const r = rcReply.data
    const rows = groupByCard(parseRc({ data: [r[0], r[0], { ...r[3], login_time: "2026-10-30" }] }), 12, 2026)
    expect(rows).toHaveLength(1)
    expect(rows[0].txns).toHaveLength(1)
  })

  it("keeps the next month's first days (late distribution)", () => {
    const r = { ...rcReply.data[0], login_time: "2027-01-02", txn_id: "X" }
    expect(groupByCard(parseRc({ data: [r] }), 12, 2026)).toHaveLength(1)
  })
})

describe("chooseRows (review #10)", () => {
  it("keeps saved rows when the portal returns nothing", () => {
    const old = [card("1")]
    expect(chooseRows(old, [])).toEqual({ rows: old, keptOld: true })
  })
  it("uses new rows otherwise", () => {
    expect(chooseRows([card("1")], [card("2")]).rows[0].card_number).toBe("2")
    expect(chooseRows(null, []).keptOld).toBe(false)
  })
})

describe("pending lists", () => {
  it("uses the uploaded list", () => {
    const p = pendingFromMaster(
      [{ rc_number: "1", scheme: "PHH", member_name: "A" }, { rc_number: "2", scheme: "AAY", member_name: "" }],
      [card("1")],
    )
    expect(p).toEqual([{ rc_number: "2", scheme: "AAY", member_name: "—" }])
  })
  it("unique RCs of previous months − this month's Mila", () => {
    const res = pendingFromHistory(
      [[card("1"), card("2"), card("9")], [card("3", "AAY"), card("2")], []],
      [card("1"), card("8")],
    )
    expect(res.registered).toBe(4)
    expect(res.collected).toBe(2)
    expect(res.pending.map(p => p.rc_number)).toEqual(["2", "3", "9"])
    expect(res.pending[1].scheme).toBe("AAY")
    expect(res.old_months).toBe(0)
  })
  it("ePoS changed all card numbers: months with old numbers are not counted as Baaki", () => {
    const old = (n: number) => card(`1021000000000000000${n}`)            // 20 digits
    const old24 = (n: number) => card(`10220000000000000000000${n}`)      // 24 digits
    const now = (n: number) => card(`10100000000${n}`)                    // 12 digits
    // December: every earlier month has old numbers
    expect(pendingFromHistory([[old(1), old24(2)], [old(1)], [old24(2)]], [now(1)])).toMatchObject({ old_months: 3, registered: 0, pending: [] })
    // January: December counts, older months don't, also before the first card comes
    const jan = [[now(1), now(2)], [old(1)], [old24(2)]]
    expect(pendingFromHistory(jan, [now(1)])).toMatchObject({ old_months: 2, registered: 2, pending: [{ rc_number: now(2).card_number }] })
    expect(pendingFromHistory(jan, [])).toMatchObject({ old_months: 2, registered: 2 })
    // November and earlier still work among themselves
    expect(pendingFromHistory([[old(1), old24(2)]], [old(1)])).toMatchObject({ old_months: 0, registered: 2 })
    expect(sameNumbering([], ["1"])).toBe(true)
  })
})

describe("captcha, RC details, stock register", () => {
  it("turns the captcha reply into an image", () => {
    expect(parseCaptcha({ image: "/9j/4AAQ", salt: "s" })).toEqual({ image: "data:image/jpeg;base64,/9j/4AAQ", salt: "s" })
    expect(() => parseCaptcha({})).toThrow()
  })

  it("reads members, ration left and visits; partial collection shows as balance", () => {
    const d = parseRcDetails(rcDetailsReply, "100000000002", 12, 2026)
    expect(d.members).toHaveLength(2)
    expect(d.members[0]).toMatchObject({ name: "DEMO HEAD", age: "41", gender: "F", mobile: "9876500000", seeded: true, ekyc: true })
    expect(d.members[1]).toMatchObject({ mobile: "", seeded: false, ekyc: false })
    expect(d.entitlement).toEqual([
      { item: "Wheat", unit: "Kg", allocated: 10, left: 5 },
      { item: "Rice", unit: "Kg", allocated: 14, left: 8 },
    ])
    expect(hasBalance(d)).toBe(true)
    expect(d.txns[0].items).toEqual([{ name: "Wheat", qty: 5 }, { name: "Rice", qty: 6 }])
  })

  it("reports a wrong captcha", () => {
    expect(() => parseRcDetails({ respcode: 401, respmsg: "Invalid Captcha" }, "1", 12, 2026)).toThrow("Invalid Captcha")
  })

  it("adds all rice types together for rice left", () => {
    const s = parseStockRegister(stockReply)
    expect(s.wheat_left).toBe(2050)
    expect(s.rice_left).toBe(-40546 + 44082)
    expect(s.lines).toHaveLength(3)
  })

  it("normalises mobile numbers", () => {
    expect(normalizePhone("+91 98765 00000")).toBe("9876500000")
    expect(normalizePhone("12345")).toBe("")
  })
})

describe("beneficiary upload (review #3)", () => {
  it("accepts different column names, a BOM, repeated cards and a phone column", () => {
    const { rows, duplicates } = parseMasterCsv("\uFEFFRC Number,Category,Name,Mobile\n1,phh,Ram,\n2,AAY,,98765 00000\n1,PHH,Ram Kumar,\n,PHH,x,\n")
    expect(duplicates).toBe(1)
    expect(rows).toEqual([
      { rc_number: "1", scheme: "PHH", member_name: "Ram Kumar" },
      { rc_number: "2", scheme: "AAY", member_name: "", phone: "9876500000" },
    ])
  })
  it("merges instead of replacing, and never blanks a filled field", () => {
    const { rows, result } = mergeMaster(
      [{ rc_number: "1", scheme: "PHH", member_name: "Ram" }, { rc_number: "5", scheme: "AAY", member_name: "Sita" }],
      [{ rc_number: "1", scheme: "", member_name: "" }, { rc_number: "2", scheme: "PHH", member_name: "Mohan" }, { rc_number: "5", scheme: "PHH", member_name: "Sita" }],
    )
    expect(result).toMatchObject({ added: 1, updated: 1, unchanged: 1, total: 3 })
    expect(rows.find(r => r.rc_number === "1")).toEqual({ rc_number: "1", scheme: "PHH", member_name: "Ram" })
    expect(rows.find(r => r.rc_number === "5")?.scheme).toBe("PHH")
  })
})

describe("paginate", () => {
  it("pages, clamps bad pages, and 0 means all", () => {
    const items = Array.from({ length: 500 }, (_, i) => i)
    expect(paginate(items, 2, 100)[0]).toBe(100)
    expect(paginate(items, -3, 10)[0]).toBe(0)
    expect(paginate(items, 1, 0)).toHaveLength(500)
  })
})

describe("faster other-shop check", () => {
  const tx = (fps: string): TxRow => ({ card_number: "1", collection_date: "", scheme: "PHH", wheat: 0, rice: 0,
    txns: [{ txn_id: "", date: "", time: "", wheat: 0, rice: 0, receipt_id: "", auth: "", linked_fps: fps, amount: 0 }] })

  it("reads portability counts, falling back to all transactions", () => {
    expect(parseShopCounts({ data: [{ fps_id: "A", avail_trans: 9, avail_port_trans: 2 }, { fps_id: "B", avail_trans: 4 }] }))
      .toEqual([{ fps_id: "A", avail_trans: 9, avail_port_trans: 2 }, { fps_id: "B", avail_trans: 4, avail_port_trans: 4 }])
  })

  it("puts the shops our customers visit most first", () => {
    const shops = [{ fps_id: "111", avail_port_trans: 50 }, { fps_id: "222", avail_port_trans: 1 }, { fps_id: "333", avail_port_trans: 9 }]
    const own = [[tx("222"), tx("222"), tx("333"), tx("Self")]]
    expect(neighboursFirst(shops, own).map(s => s.fps_id)).toEqual(["222", "333", "111"])
  })
})
