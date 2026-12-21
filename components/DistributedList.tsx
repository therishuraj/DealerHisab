"use client"
// Mila list: one row per card (a card that came twice shows "2×").
// Search covers every card, not just the current page. Tap a card for details.
import { useEffect, useMemo, useState } from "react"
import { fetchDistributed } from "@/lib/api"
import { useLang } from "@/lib/LanguageContext"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import { paginate, txnCount } from "@/lib/logic"
import type { TxRow } from "@/lib/types"
import CardList, { Badge, shortDate } from "./CardList"
import { PageButtons, SizePicker, usePageSize } from "./Pager"
import RcSheet from "./RcSheet"

interface Props { fps_id: string; month: number; year: number; shop: string; reloadKey?: unknown }

export default function DistributedList({ fps_id, month, year, shop, reloadKey }: Props) {
  const { t } = useLang()
  const L = useL()
  const [rows, setRows] = useState<TxRow[] | null>(null)
  const [page, setPage] = useState(1)
  const [size, setSize] = usePageSize()
  const [filter, setFilter] = useState("")
  const [open, setOpen] = useState<TxRow | null>(null)

  useEffect(() => {
    setRows(null)
    setPage(1)
    fetchDistributed(fps_id, month, year)
      .then(setRows)
      .catch(e => { log.error("mila", "Could not load Mila list", e); setRows([]) })
  }, [fps_id, month, year, reloadKey])

  const q = filter.trim().toLowerCase()
  const filtered = useMemo(
    () => (rows ?? []).filter(r => !q || r.card_number.includes(q) || r.scheme.toLowerCase() === q),
    [rows, q],
  )
  useEffect(() => setPage(1), [filter, size])
  const pageRows = paginate(filtered, page, size)
  const start = size === 0 ? 0 : (page - 1) * size

  function downloadCSV() {
    if (!rows?.length) return
    const out = ["Card Number,Scheme,Date,Time,Wheat kg,Rice kg,Receipt,Auth,Card's shop"]
    for (const r of rows) for (const x of r.txns) out.push([r.card_number, r.scheme, x.date, x.time, x.wheat, x.rice, x.receipt_id, x.auth, x.linked_fps].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([out.join("\n")], { type: "text/csv" }))
    a.download = `mila_${fps_id}_${month}_${year}.csv`
    a.click()
  }

  if (rows === null) return <p style={{ textAlign: "center", padding: "32px 0", color: "var(--nm-text-faint)", fontSize: "13px" }}>{t.loading}</p>

  return (
    <div>
      <div style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
        <input type="search" placeholder={t.cardSearch} value={filter} onChange={e => setFilter(e.target.value)}
          className="nm-input" inputMode="numeric" style={{ flex: 1, minWidth: 0, fontSize: "13px", padding: "9px 12px" }} />
        <SizePicker size={size} onChange={setSize} />
        <button onClick={downloadCSV} className="nm-btn-secondary" style={{ padding: "9px 10px", fontSize: "12px", flexShrink: 0 }}>CSV</button>
      </div>

      <p style={{ fontSize: "11px", color: "var(--nm-text-faint)", marginBottom: "8px" }}>
        {q
          ? `${filtered.length} ${L("found", "मिले", "mile")}`
          : `${rows.length} ${L("cards", "कार्ड", "card")} · ${txnCount(rows)} ${L("transactions", "लेन-देन", "transaction")}`}
        {" · "}{L("Tap a card for details", "विवरण के लिए कार्ड दबाएं", "Details ke liye card dabayein")}
      </p>

      <CardList
        headers={[t.colHash, t.colCardNumber, t.colDate, t.colScheme]}
        empty={t.noRecord}
        rows={pageRows.map((r, i) => ({
          key: r.card_number,
          n: start + i + 1,
          card: r.card_number,
          badge: r.txns.length > 1 ? <Badge>{r.txns.length}×</Badge> : undefined,
          middle: r.txns.length > 1 ? `${shortDate(r.txns[0].date)} +${r.txns.length - 1}` : shortDate(r.collection_date),
          scheme: r.scheme,
          onClick: () => setOpen(r),
        }))}
      />
      <PageButtons page={page} size={size} total={filtered.length} onPage={setPage} />

      {open && (
        <RcSheet fps={fps_id} rc={open.card_number} scheme={open.scheme} month={month} year={year} row={open} shop={shop} onClose={() => setOpen(null)} />
      )}
    </div>
  )
}
