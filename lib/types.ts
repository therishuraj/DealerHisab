// Shapes used across the app. All data lives on the phone (see lib/store.ts).

export type Scheme = "PHH" | "AAY" | string

/** What the Baaki list is counted against (Settings). */
export type BaakiBase = "3" | "6" | "registered"

export interface Dealer {
  fps_id: string
  state: string
  dist_code: string
  dist_name: string
  afso_code: string
  afso_name: string
  del_name: string
  total_cards: number
  fetched_at: string | null
}

/** One transaction on the portal (one receipt). A card can have several in a month. */
export interface Txn {
  txn_id: string
  date: string          // "2026-12-12"
  time: string          // "12:55" or "" if unknown
  wheat: number         // kg
  rice: number          // kg
  receipt_id: string
  auth: string          // "F" finger, "I" iris, other codes as given
  linked_fps: string    // portal's port_check: "Self" or the card's home shop ID
  amount: number
}

/** One ration card's collections in a month (all its transactions kept). */
export interface TxRow {
  card_number: string
  collection_date: string  // first collection, "2026-12-12 12:55"
  scheme: Scheme
  txns: Txn[]
  wheat: number
  rice: number
}

/** The portal's own monthly numbers for a shop (from the shop list). */
export interface MonthSummary {
  total_cards: number
  avail_cards: number
  avail_trans: number
  avail_port_cards: number
  avail_port_trans: number
  as_of?: string         // the date ePoS had these numbers for (they can be some days old)
}

export interface Member {
  name: string
  age: string
  gender: string
  mobile: string
  seeded: boolean
  ekyc: boolean
  active: boolean
}

export interface EntLine { item: string; unit: string; allocated: number; left: number }
export interface AuthLine { type: string; ok: boolean; message: string; member: string; date: string; fps: string }
export interface PortalTxnLine { date: string; member: string; type: string; fps: string; items: { name: string; qty: number }[] }

/** Full RC details from the portal's RC search (needs a captcha). */
export interface RcDetails {
  rc_number: string
  month: number
  year: number
  scheme: string
  fps_id: string
  members: Member[]
  entitlement: EntLine[]
  auths: AuthLine[]
  txns: PortalTxnLine[]
  fetched_at: string
}

export interface StockLine {
  item: string
  unit: string
  allotted: number
  opening: number
  received: number
  issued: number
  closing: number
}

export interface StockRegister {
  fps_id: string
  month: number
  year: number
  lines: StockLine[]
  wheat_left: number
  rice_left: number
  refreshed: string
  fetched_at: string
}

export interface Captcha { image: string; salt: string }

export interface MasterRow {
  rc_number: string
  scheme: Scheme
  member_name: string
  phone?: string
}

/**
 * Where the month's data came from. "updating" = the saved copy is shown while
 * the new one is on its way; "saved" = ePoS could not be reached, older copy shown.
 */
export interface Freshness {
  status: "fresh" | "updating" | "saved"
  fetched_at: string | null
}

export interface Stats {
  fps_id: string
  month: number
  year: number
  registered: number            // portal total_cards
  mila_cards: number            // unique RCs that collected
  mila_txns: number             // transactions (a card can have 2+)
  repeat_cards: number          // cards with 2+ transactions
  distribution_pct: number      // mila_cards / registered
  portal: MonthSummary | null   // portal's own numbers, to cross-check
  own_collected: number | null  // avail_cards − avail_port_cards
  baaki_registered: number | null
  base: BaakiBase
  list_available: boolean       // false: no list to compare with, so base_total and baaki mean nothing
  old_numbers: number           // see PendingList
  list_used: number             // see PendingList
  base_total: number | null     // unique RCs in the Baaki base (N months or uploaded list)
  baaki: number | null          // the Baaki list count (not at your shop, not found elsewhere)
  elsewhere: number | null      // found taking ration at another shop
  checked: boolean              // see PendingList
  freshness: Freshness
}

export type DistributedItem = TxRow

export interface DayWise {
  fps_id: string
  month: number
  year: number
  data: { date: string; count: number }[]
}

export interface TrendPoint {
  month: number
  year: number
  distributed: number | null   // null: ePoS did not give that month
}

export interface Trends {
  fps_id: string
  trends: TrendPoint[]
}

/** Different cards that came in some months, and which months were counted. */
export interface UniqueCards {
  cards: number
  months: { month: number; year: number }[]   // oldest first
}

export interface SchemeSplit {
  fps_id: string
  month: number
  year: number
  PHH: { cards: number; wheat: number; rice: number }
  AAY: { cards: number; wheat: number; rice: number }
}

/** Where a Baaki card was found taking ration at another shop. */
export interface Elsewhere {
  other_fps: string        // "" if unknown (manual)
  date: string             // "2026-12-12" or ""
  wheat: number
  rice: number
  source: "scan" | "details" | "manual"
}

export interface PendingItem {
  rc_number: string
  scheme: Scheme
  member_name: string
  phone?: string
  partial?: boolean        // took part of the ration (from saved RC details)
  elsewhere?: Elsewhere    // took ration at another shop
  manual_conflict?: boolean // marked by hand, but RC details show nothing taken anywhere
}

export interface PendingList {
  fps_id: string
  month: number
  year: number
  source: BaakiBase
  has_master: boolean
  list_available: boolean     // false: "registered" chosen but no list uploaded, or only old card numbers
  old_numbers: number         // months (or 1 = uploaded list) left out because ePoS changed the card numbers
  list_used: number           // cards of the uploaded list counted in the base (0 = list not used)
  not_listed: PendingItem[]   // came this month, but are not in the base (only when the list is used)
  came: number                // cards of the base that came to this shop
  base_total: number          // unique RCs in the base
  distributed: number         // Mila cards this month
  pending: PendingItem[]      // did not come at all
  elsewhere: PendingItem[]    // took ration at another shop (`partial`: only part of it)
  checked: boolean            // every other shop in the block was read for all of `pending`
}

export interface MasterStatus {
  fps_id: string
  has_master: boolean
  total: number
  uploaded_at: string | null
}

export interface StockInput {
  fps_id: string
  month: number
  year: number
  wheat_allocated: number
  wheat_distributed: number
  rice_allocated: number
  rice_distributed: number
  notes: string
}

export interface Stock extends StockInput {
  has_data: boolean
  wheat_balance: number
  rice_balance: number
  updated_at?: string | null
}

export interface MergeResult {
  added: number
  updated: number
  unchanged: number
  duplicates_in_file: number
  total: number
}
