// Made-up replies in the same shape as real ePoS replies (no real people or shops).
export const FPS = "122300000001"

const row = (rc: string, ts: string, wheat: number, rice: number, extra: Record<string, unknown> = {}) => ({
  txn_id: `NIC${rc}${ts}PDSBR4`,
  existing_rc_number: rc,
  trans_status: "F",
  scheme_short_name: "PHH",
  scheme_id: 31,
  receipt_id: `R${ts.slice(8, 14)}`,
  amount: 0,
  port_check: "122300000077",
  trans_time: 2140,
  auth_time: 1511,
  login_time: `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`,
  commodities: [{ qty: wheat, name: "wheat" }, { qty: rice, name: "rice" }],
  ...extra,
})

/** December 2026: card ...02 came twice (wheat, then rice); card ...04 used iris; ...05 is "Self". */
export const rcReply = {
  status: 200,
  header: `Transaction Details for FPS ${FPS} / Demo / Demo in December'2026`,
  data: [
    row("100000000001", "20261203101500123", 10, 15),
    row("100000000002", "20261212125556731", 12, 0),
    row("100000000002", "20261214093010004", 0, 18),
    row("100000000003", "20261205110000000", 5, 6),
    row("100000000004", "20261206160501000", 4, 6, { trans_status: "I", scheme_short_name: "AAY", scheme_id: 2 }),
    row("100000000005", "20261207080000000", 2, 3, { port_check: "Self" }),
  ],
}

/** Same as the real case: 311 rows for 310 cards (one card came twice). */
export function bigRcReply() {
  const data = []
  for (let i = 1; i <= 310; i++) {
    const rc = `1000000${String(i).padStart(5, "0")}`
    data.push(row(rc, `202612${String(1 + (i % 20)).padStart(2, "0")}10${String(i % 60).padStart(2, "0")}00000`, 5, 7))
  }
  data.push(row("100000000007", "20261221153000000", 0, 7))
  return { status: 200, data }
}

export const shopListReply = {
  data: [{
    fps_id: FPS, del_name: "DEMO DEALER", dist_name: "Demo District", afso_name_en: "Demo Block",
    total_cards: 247, avail_cards: 310, avail_trans: 311, avail_port_cards: 278, avail_port_trans: 279,
  }],
}

export const rcDetailsReply = {
  respcode: 200, respmsg: "sucess",
  beneficaryMemberList: [
    { member_id: "1", rc_id: "100000000002", member_name_en: "DEMO HEAD", mob_no: "9876500000", active: "Y", scheme_short_name: "PHH", uid: "seeded", fps_id: FPS, gender_type_gt_type_id: 2, kyc_uid: "Y", member_age: "41" },
    { member_id: "2", rc_id: "100000000002", member_name_en: "DEMO CHILD", mob_no: "", active: "Y", scheme_short_name: "PHH", uid: "not seeded", fps_id: FPS, gender_type_gt_type_id: 1, kyc_uid: "", member_age: "9" },
  ],
  benficaryEntitlementList: [
    { comm_name_eng: "Wheat", unit_type: "Kg", allocation_qty: "10.000", bal_quantity_entitled: "5.000", month_short_name: "December" },
    { comm_name_eng: "Rice", unit_type: "Kg", allocation_qty: "14.000", bal_quantity_entitled: "8.000", month_short_name: "December" },
  ],
  benficaryAuthenticationsList: [{ fps_id: FPS, auth_type: "Bio", response_code: "y", error_desc: "", member_name_en: "DEMO HEAD", auth_time: "12-12-2026", total: 1 }],
  benficaryTransList: [{ trans_status: "Bio", port_fpsid: FPS, availed_member_name: "DEMO HEAD", month: 12, year: 2026, avail_date: "12-12-2026", commoditylist: [{ comm_short: "Wheat", allot_qty: 5 }, { comm_short: "Rice", allot_qty: 6 }] }],
}

export const stockReply = [
  { commNameEn: "Wheat", commMeasureUnit: "Kg", allottedQty: 3065, ob: 895, receivedQty: 3065, issuedQty: 1910, cb: 2050, refreshTime: "2026-12-21 22:32:25.7+05:30" },
  { commNameEn: "Rice", commMeasureUnit: "Kg", allottedQty: 0, ob: -37681, receivedQty: 0, issuedQty: 2865, cb: -40546 },
  { commNameEn: "Fortified Parboiled Rice", commMeasureUnit: "Kg", allottedQty: 44082, ob: 0, receivedQty: 44082, issuedQty: 0, cb: 44082 },
]
