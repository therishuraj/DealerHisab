// Made-up portal replies for the browser preview and tests. A web browser can't
// call the real portal (it blocks cross-site requests), so outside the Android
// app every shop shows this demo data. Inside the app only the FPS ID "DEMO" does. All names and numbers are fake, and the
// demo never returns mobile numbers (so nothing can dial a real person).
// Reply shapes follow the real ePoS replies.
import { isDemoFps } from "./logic"
import type { Portal } from "./portal"

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function rng(seed: number) {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Digits used to make card and neighbour numbers; DEMO gets 000…, which no real shop has. */
const digits = (fps: string) => (isDemoFps(fps) ? "000000000000" : fps)

const p2 = (n: number) => String(n).padStart(2, "0")
const BLOCKS = 6
const blockOf = (fps: string) => String(hash(fps) % BLOCKS + 1).padStart(5, "0")

interface DemoCard { rc: string; scheme: "PHH" | "AAY"; members: number }

function cards(fps: string): DemoCard[] {
  const r = rng(hash(fps))
  const total = 120 + Math.floor(r() * 120)
  return Array.from({ length: total }, (_, i) => ({
    rc: `9${digits(fps).slice(1, 4)}${String(hash(fps) % 1000).padStart(3, "0")}${String(i + 1).padStart(5, "0")}`,
    scheme: r() < 0.2 ? "AAY" : "PHH",
    members: 1 + Math.floor(r() * 6),
  }))
}

/** kg per month: PHH 2 kg wheat + 3 kg rice per member; AAY 14 + 21 per card. */
const allocation = (c: DemoCard) => c.scheme === "AAY" ? { wheat: 14, rice: 21 } : { wheat: 2 * c.members, rice: 3 * c.members }

interface DemoTxn { rc: string; scheme: string; date: string; time: string; wheat: number; rice: number; port: string; auth: string; seq: number }

/** One month of collections for a shop: some cards come twice, some take only part. */
function month(fps: string, y: number, m: number): { txns: DemoTxn[]; left: Map<string, { wheat: number; rice: number }> } {
  const today = new Date()
  const left = new Map<string, { wheat: number; rice: number }>()
  if (y > today.getFullYear() || (y === today.getFullYear() && m > today.getMonth() + 1)) return { txns: [], left }
  const isCurrent = y === today.getFullYear() && m === today.getMonth() + 1
  const r = rng(hash(`${fps}|${y}|${m}`))
  const maxDay = Math.min(isCurrent ? today.getDate() : new Date(y, m, 0).getDate(), 25)
  const share = isCurrent ? 0.35 + 0.4 * (today.getDate() / 31) : 0.78 + r() * 0.15
  const txns: DemoTxn[] = []
  let seq = 0
  const day = () => 1 + Math.floor(r() * maxDay)
  const time = () => `${p2(9 + Math.floor(r() * 9))}:${p2(Math.floor(r() * 60))}:${p2(Math.floor(r() * 60))}`
  const base = (c: { rc: string; scheme: string }, port: string) => ({ rc: c.rc, scheme: c.scheme, port, auth: r() < 0.05 ? "I" : "F" })

  for (const c of cards(fps)) {
    if (r() > share) continue
    const a = allocation(c)
    const roll = r()
    const d1 = day()
    if (roll < 0.06) {
      // came twice: wheat one day, rice another
      const d2 = Math.min(maxDay, d1 + 1 + Math.floor(r() * 3))
      txns.push({ ...base(c, "Self"), date: `${y}-${p2(m)}-${p2(d1)}`, time: time(), wheat: a.wheat, rice: 0, seq: seq++ })
      txns.push({ ...base(c, "Self"), date: `${y}-${p2(m)}-${p2(d2)}`, time: time(), wheat: 0, rice: a.rice, seq: seq++ })
    } else if (roll < 0.1) {
      // took only half so far
      const w = Math.floor(a.wheat / 2), ri = Math.floor(a.rice / 2)
      txns.push({ ...base(c, "Self"), date: `${y}-${p2(m)}-${p2(d1)}`, time: time(), wheat: w, rice: ri, seq: seq++ })
      left.set(c.rc, { wheat: a.wheat - w, rice: a.rice - ri })
    } else {
      txns.push({ ...base(c, "Self"), date: `${y}-${p2(m)}-${p2(d1)}`, time: time(), wheat: a.wheat, rice: a.rice, seq: seq++ })
    }
  }
  // a few visitors from other shops (portability)
  for (let i = 0; i < 3; i++) {
    const visitor = { rc: `8${String(Math.floor(r() * 1e10)).padStart(10, "0")}`, scheme: "PHH" }
    txns.push({ ...base(visitor, `${digits(fps).slice(0, 7)}${String(Math.floor(r() * 99999)).padStart(5, "0")}`), date: `${y}-${p2(m)}-${p2(day())}`, time: time(), wheat: 4, rice: 6, seq: seq++ })
  }
  return { txns, left }
}

/** Other shops in the same demo block. */
const neighbours = (fps: string) => Array.from({ length: 12 }, (_, i) => `${digits(fps).slice(0, 7)}${String(90001 + i)}`)

/**
 * A neighbour's month: its own cards, plus some of the searched shop's cards
 * that did not come to the searched shop (portability), so the other-shop
 * check has something to find.
 */
function neighbourMonth(own: string, searched: string, y: number, m: number): DemoTxn[] {
  const { txns } = month(own, y, m)
  if (!searched || own === searched) return txns
  const came = new Set(month(searched, y, m).txns.map(t => t.rc))
  const today = new Date()
  const maxDay = y === today.getFullYear() && m === today.getMonth() + 1 ? Math.min(today.getDate(), 25) : 25
  let seq = 5000
  for (const c of cards(searched)) {
    if (came.has(c.rc) || hash(`${c.rc}|${own}|${y}|${m}`) % 45 !== 0) continue
    const a = allocation(c)
    txns.push({ rc: c.rc, scheme: c.scheme, port: searched, auth: "F", date: `${y}-${p2(m)}-${p2(1 + (hash(c.rc) % maxDay))}`, time: "11:15:00", wheat: a.wheat, rice: a.rice, seq: seq++ })
  }
  return txns
}

const ts = (t: DemoTxn) => `${t.date.replace(/-/g, "")}${t.time.replace(/:/g, "")}${String(t.seq % 1000).padStart(3, "0")}`

function rcReply(fps: string, date: string, searched: string) {
  const [y, m] = date.split("-").map(Number)
  const txns = neighbourMonth(fps, searched, y, m)
  if (!txns.length) return { status: 204 }
  return {
    status: 200,
    header: `Transaction Details for FPS ${fps} (demo)`,
    data: txns.map(t => ({
      txn_id: `DEMO${String(hash(t.rc) % 1e12).padStart(12, "0")}${ts(t)}PDSBR${t.seq}`,
      existing_rc_number: t.rc,
      trans_status: t.auth,
      scheme_short_name: t.scheme,
      scheme_id: t.scheme === "AAY" ? 2 : 31,
      receipt_id: `D${String(100000 + t.seq)}`,
      amount: 0,
      port_check: t.port,
      trans_time: 2100,
      auth_time: 1500,
      login_time: t.date,
      commodities: [{ qty: t.wheat, name: "wheat" }, { qty: t.rice, name: "rice" }],
    })),
  }
}

function summary(fps: string, date: string, searched = "") {
  const [y, m] = date.split("-").map(Number)
  const txns = neighbourMonth(fps, searched, y, m)
  const all = new Set(txns.map(t => t.rc))
  const port = txns.filter(t => t.port !== "Self")
  return {
    total_cards: cards(fps).length,
    avail_cards: all.size, avail_trans: txns.length,
    avail_port_cards: new Set(port.map(t => t.rc)).size, avail_port_trans: port.length,
  }
}

// ── Captcha (demo: the answer is printed in the picture) ─────────────────────

const captchaText = (salt: string) => (hash(salt) % 900000 + 100000).toString(36).slice(0, 5)

function captchaReply() {
  const salt = `demo-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="50"><rect width="160" height="50" fill="#f1f1f1"/><text x="20" y="34" font-family="monospace" font-size="26" fill="#333" letter-spacing="4">${captchaText(salt)}</text><line x1="5" y1="40" x2="155" y2="12" stroke="#999"/></svg>`
  const b64 = typeof btoa === "function" ? btoa(svg) : Buffer.from(svg).toString("base64")
  return { image: b64, salt }
}

const wrongCaptcha = (b: Record<string, string>) => (b.captcha ?? "").trim().toLowerCase() !== captchaText(b.salt ?? "")

function rcDetails(fps: string, b: Record<string, string>) {
  if (wrongCaptcha(b)) return { respcode: 401, respmsg: "Invalid Captcha" }
  const y = Number(b.year), m = Number(b.month)
  const c = cards(fps).find(x => x.rc === b.src_no)
  if (!c) return { respcode: 204, respmsg: "No record found (demo)" }
  const a = allocation(c)
  const { txns, left } = month(fps, y, m)
  const elsewhere = neighbours(fps).flatMap(n => neighbourMonth(n, fps, y, m).filter(t => t.rc === c.rc).map(t => ({ ...t, port: n })))
  const mine = [...txns.filter(t => t.rc === c.rc).map(t => ({ ...t, port: fps })), ...elsewhere]
  const l = left.get(c.rc) ?? (mine.length ? { wheat: 0, rice: 0 } : a)
  const r = rng(hash(c.rc))
  return {
    respcode: 200, respmsg: "sucess",
    beneficaryMemberList: Array.from({ length: c.members }, (_, i) => ({
      member_id: `${c.rc}${i}`, rc_id: c.rc, member_name_en: `DEMO MEMBER ${i + 1}`, mob_no: "",
      active: "Y", scheme_short_name: c.scheme, uid: r() < 0.9 ? "seeded" : "not seeded", fps_id: fps,
      gender_type_gt_type_id: i === 0 ? 2 : 1 + Math.floor(r() * 2), member_age: String(18 + Math.floor(r() * 50)),
      kyc_uid: r() < 0.8 ? "Y" : "", dist_name_en: "Demo District", afso_name_en: "Demo Block",
    })),
    benficaryEntitlementList: [
      { comm_name_eng: "Wheat", unit_type: "Kg", allocation_qty: a.wheat.toFixed(3), bal_quantity_entitled: l.wheat.toFixed(3) },
      { comm_name_eng: "Rice", unit_type: "Kg", allocation_qty: a.rice.toFixed(3), bal_quantity_entitled: l.rice.toFixed(3) },
    ],
    benficaryAuthenticationsList: mine.map(t => ({
      fps_id: t.port, auth_type: t.auth === "I" ? "Iris" : "Bio", response_code: "y", error_desc: "",
      member_name_en: "DEMO MEMBER 1", auth_time: t.date.split("-").reverse().join("-"), total: 1,
    })),
    benficaryTransList: mine.map(t => ({
      trans_status: t.auth === "I" ? "Iris" : "Bio", port_fpsid: t.port, availed_member_name: "DEMO MEMBER 1",
      month: m, year: y, avail_date: t.date.split("-").reverse().join("-"),
      commoditylist: [{ comm_short: "Wheat", allot_qty: t.wheat }, { comm_short: "Rice", allot_qty: t.rice }],
    })),
  }
}

function stockRegister(fps: string, b: Record<string, string>) {
  if (wrongCaptcha(b)) return { respcode: 401, respmsg: "Invalid Captcha" }
  const y = Number(b.year), m = Number(b.month)
  const { txns } = month(fps, y, m)
  const wheatIssued = txns.reduce((s, t) => s + t.wheat, 0)
  const riceIssued = txns.reduce((s, t) => s + t.rice, 0)
  const line = (name: string, allotted: number, ob: number, issued: number) => ({
    fpsId: fps, commNameEn: name, commMeasureUnit: "Kg", allottedQty: allotted, ob, receivedQty: allotted,
    extraRo: 0, sixaCase: 0, issuedQty: issued, cb: ob + allotted - issued, refreshTime: `${y}-${p2(m)}-20 22:30:00`,
    scheme_id: null, prevMonth: 0, curntMonth: allotted, futrMonth: 0,
  })
  return [
    line("Wheat", Math.ceil(wheatIssued * 1.15), 120, wheatIssued),
    line("Rice", 0, -400, Math.floor(riceIssued * 0.3)),
    line("Fortified Parboiled Rice", Math.ceil(riceIssued * 1.1), 600, riceIssued - Math.floor(riceIssued * 0.3)),
  ]
}

/** `searchedFps` is the shop being looked up, so the demo block list can include it. */
export const makeDemoPortal = (searchedFps = ""): Portal => ({
  async post(path, body) {
    await new Promise(r => setTimeout(r, 150))
    const b = body as Record<string, string>
    if (path.endsWith("/office")) {
      return { data: Array.from({ length: BLOCKS }, (_, i) => ({ afso_code: String(i + 1).padStart(5, "0"), afso_name_en: `Demo Block ${i + 1}` })) }
    }
    if (path.endsWith("/DetailedTrans/fps")) return demoFpsInBlock(searchedFps, b.afsoCode, b.date)
    if (path.endsWith("/Rc")) return rcReply(b.fpsId, b.date, searchedFps)
    if (path.endsWith("/SRC_Trans_Int")) return rcDetails(searchedFps, b)
    if (path.endsWith("/getfpsStockregisterwithcaptcha")) return stockRegister(b.fps_id, b)
    throw new Error(`Demo portal: unknown path ${path}`)
  },
  async get(path) {
    await new Promise(r => setTimeout(r, 100))
    if (path.endsWith("/captcha-image")) return captchaReply()
    throw new Error(`Demo portal: unknown path ${path}`)
  },
})

/** Demo shop list for a block: the searched shop is in the block picked by its hash. */
function demoFpsInBlock(searchedFps: string, afsoCode: string, date: string) {
  if (blockOf(searchedFps) !== afsoCode) return { data: [] }
  const row = (fps: string, name: string) => ({
    fps_id: fps, del_name: name, dist_code: digits(searchedFps).slice(1, 4),
    dist_name: "Demo District", afso_code: afsoCode, afso_name_en: `Demo Block ${Number(afsoCode)}`,
    ...summary(fps, date, searchedFps),
  })
  return { data: [row(searchedFps, "DEMO DEALER"), ...neighbours(searchedFps).map((f, i) => row(f, `DEMO SHOP ${i + 1}`))] }
}

/** For tests and the preview: the captcha answer for a salt. */
export const demoCaptchaAnswer = captchaText
