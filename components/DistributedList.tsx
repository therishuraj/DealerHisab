"use client"
// Mila list: one row per card (a card that came twice shows "2×"). The search
// stays on top while the cards scroll. Tap a card for details.
import { useEffect, useMemo, useState } from "react"
import { fetchDistributed, fetchPartial } from "@/lib/api"
import { useLang } from "@/lib/LanguageContext"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import { txnCount } from "@/lib/logic"
import type { TxRow } from "@/lib/types"
import CardList, { Badge, shortDate } from "./CardList"
import CsvButton from "./CsvButton"
import ListScroll from "./ListScroll"
import RcSheet from "./RcSheet"
import SearchBox from "./SearchBox"

interface Props { fps_id: string; month: number; year: number; shop: string; reloadKey?: unknown }

export default function DistributedList({ fps_id, month, year, shop, reloadKey }: Props) {
  const { t } = useLang()
  const L = useL()
  const [rows, setRows] = useState<TxRow[] | null>(null)
  const [partial, setPartial] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState("")
  const [open, setOpen] = useState<TxRow | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => { setRows(null) }, [fps_id, month, year])
  useEffect(() => {
    let stop = false
    fetchDistributed(fps_id, month, year)
      .then(r => { if (!stop) setRows(r) })
      .catch(e => { log.error("mila", "Could not load Mila list", e); if (!stop) setRows(old => old ?? []) })
    return () => { stop = true }
  }, [fps_id, month, year, reloadKey])
  useEffect(() => {
    fetchPartial(fps_id, month, year).then(setPartial).catch(e => log.warn("mila", "Saved card details not read", e))
  }, [fps_id, month, year, reloadKey, tick])

  const q = filter.trim().toLowerCase()
  const filtered = useMemo(
    () => (rows ?? []).filter(r => !q || r.card_number.includes(q) || r.scheme.toLowerCase() === q),
    [rows, q],
  )

  function csvLines() {
    const out = ["Card Number,Scheme,Date,Time,Wheat kg,Rice kg,Receipt,Auth,Card's shop"]
    for (const r of rows ?? []) for (const x of r.txns) out.push([r.card_number, r.scheme, x.date, x.time, x.wheat, x.rice, x.receipt_id, x.auth, x.linked_fps].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
    return out
  }

  if (rows === null) return <p style={{ textAlign: "center", padding: "32px 0", color: "var(--nm-text-faint)", fontSize: "16px" }}>{t.loading}</p>

  return (
    <>
      <div style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
        <SearchBox placeholder={t.cardSearch} value={filter} onChange={setFilter} numeric />
        <CsvButton name={`${L("received", "mila")}_${fps_id}_${month}_${year}.csv`} lines={csvLines} disabled={!rows.length} />
      </div>

      <ListScroll label={t.tabMila}>
        <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", marginBottom: "8px" }}>
          {q
            ? `${filtered.length} ${L("found", "मिले")}`
            : `${rows.length} ${L("cards", "कार्ड")} · ${txnCount(rows)} ${L("transactions", "लेन-देन")}`}
          {" · "}{L("Tap a card for details", "विवरण के लिए कार्ड दबाएं")}
        </p>
        <CardList
          headers={[t.colHash, t.colCardNumber, t.colDate, t.colScheme]}
          empty={t.noRecord}
          rows={filtered.map((r, i) => ({
            key: r.card_number,
            n: i + 1,
            card: r.card_number,
            sub: r.txns.length > 1 ? `${r.txns.length} ${L("times", "बार आए")}` : undefined,
            badge: partial.has(r.card_number) ? <Badge>{L("Ration left", "अधूरा")}</Badge> : undefined,
            middle: shortDate(r.txns[0]?.date ?? r.collection_date),
            scheme: r.scheme,
            onClick: () => setOpen(r),
          }))}
        />
      </ListScroll>

      {open && (
        <RcSheet fps={fps_id} rc={open.card_number} scheme={open.scheme} month={month} year={year} row={open} shop={shop}
          onClose={() => setOpen(null)} onChanged={() => setTick(x => x + 1)} />
      )}
    </>
  )
}
