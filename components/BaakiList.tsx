"use client"
// Baaki cards: did not come at all, or came but took only part (Adhura).
// Call / WhatsApp icons show when a number is saved for that card — one
// person at a time, the dealer presses call/send. Tap a card for details.
import { useCallback, useEffect, useMemo, useState } from "react"
import { fetchPendingList } from "@/lib/api"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import { paginate } from "@/lib/logic"
import type { PendingItem, PendingList } from "@/lib/types"
import CardList, { Badge, shortDate } from "./CardList"
import OldNumbers from "./OldNumbers"
import ScanStatus from "./ScanStatus"
import { ContactIcons, PhoneEditor } from "./Contact"
import { PageButtons, SizePicker, usePageSize } from "./Pager"
import RcSheet from "./RcSheet"
import Sheet from "./Sheet"

const srcLabel = (s: string) => (s === "details" ? "ePoS ✓" : s === "scan" ? "Scan" : "Manual")

export default function BaakiList({ fps_id, month, year, shop, reloadKey, onChanged }: {
  fps_id: string; month: number; year: number; shop: string; reloadKey?: unknown; onChanged?: () => void
}) {
  const { lang, t } = useLang()
  const L = useL()
  const [data, setData] = useState<PendingList | null>(null)
  const [tab, setTab] = useState<"none" | "elsewhere" | "partial">("none")
  const [filter, setFilter] = useState("")
  const [page, setPage] = useState(1)
  const [size, setSize] = usePageSize()
  const [open, setOpen] = useState<PendingItem | null>(null)
  const [addFor, setAddFor] = useState<PendingItem | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    fetchPendingList(fps_id, month, year)
      .then(setData)
      .catch(e => { log.error("baaki", "Could not build Baaki list", e); setData(null) })
  }, [fps_id, month, year, reloadKey, tick])
  useEffect(() => { setData(null); setPage(1) }, [fps_id, month, year])

  const changed = useCallback(() => { setTick(x => x + 1); onChanged?.() }, [onChanged])

  const items = useMemo(() => (tab === "none" ? data?.pending : tab === "elsewhere" ? data?.elsewhere : data?.partial) ?? [], [data, tab])
  const q = filter.trim().toLowerCase()
  const filtered = useMemo(
    () => items.filter(r => !q || r.rc_number.includes(q) || r.member_name.toLowerCase().includes(q) || (r.phone ?? "").includes(q)),
    [items, q],
  )
  useEffect(() => setPage(1), [filter, size, tab])
  const pageRows = paginate(filtered, page, size)
  const start = size === 0 ? 0 : (page - 1) * size
  const showNames = items.some(r => r.member_name && r.member_name !== "—")

  function downloadCSV() {
    if (!items.length) return
    const q2 = (v: string) => `"${v.replace(/"/g, '""')}"`
    const csv = ["RC Number,Scheme,Name,Mobile", ...items.map(r => [r.rc_number, r.scheme, r.member_name, r.phone ?? ""].map(q2).join(","))].join("\n")
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    a.download = `baaki_${fps_id}_${month}_${year}.csv`
    a.click()
  }

  /** Share the list (not messages to people) in one chat the dealer chooses. */
  function shareList() {
    const rows = items.slice(0, 20).map((r, i) => `${i + 1}. ${r.rc_number} (${r.scheme})`).join("\n")
    const msg = [
      `📋 *${t.waPendingList} ${mName(month, lang)} ${year}*`, `🏪 ${shop}`, ``, `${t.waBaaki}: ${items.length}`,
      rows ? `\n*${t.waBaakiCards20}*\n${rows}` : "",
      items.length > 20 ? `\n${t.waMorePre} ${items.length - 20} ${t.waMorePost}` : "",
    ].filter(Boolean).join("\n")
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank")
  }

  if (data === null) return <p style={{ textAlign: "center", padding: "28px 0", color: "var(--nm-text-faint)", fontSize: "13px" }}>{t.loading}</p>

  if (!data.list_available && data.old_numbers) return <OldNumbers base={data.source} />

  if (!data.list_available) {
    return (
      <div className="nm-flat" style={{ padding: "14px", fontSize: "12px", color: "var(--nm-text-muted)", lineHeight: 1.6 }}>
        {L("Baaki is set to count against the registered card list, but no list is saved on this phone. Upload the list (CSV) on the Baaki screen, or choose 3 or 6 months in Settings.",
           "बाकी को रजिस्टर्ड कार्ड सूची से गिनना चुना है, पर इस फ़ोन में कोई सूची नहीं है। बाकी स्क्रीन पर सूची (CSV) अपलोड करें, या सेटिंग्स में 3 या 6 महीने चुनें।",
           "Baaki ko registered card list se ginna chuna hai, par is phone mein koi list nahi hai. Baaki screen par list (CSV) upload karein, ya Settings mein 3 ya 6 mahine chunein.")}
      </div>
    )
  }

  return (
    <div>
      <div className="nm-tab-bar" style={{ marginBottom: "10px" }}>
        {(["none", "elsewhere", "partial"] as const).map(k => (
          <button key={k} onClick={() => setTab(k)} className={k === tab ? "nm-tab-active" : "nm-tab-inactive"}
            style={{ flex: 1, padding: "7px 4px", fontSize: "11px", lineHeight: 1.25, border: "none", background: "transparent", cursor: "pointer", fontWeight: k === tab ? 700 : 500 }}>
            {k === "none" ? L("Did not come", "बिल्कुल नहीं आए", "Bilkul nahi aaye")
              : k === "elsewhere" ? L("Other shop", "दूसरी दुकान से लिया", "Dusri dukaan se liya")
              : L("Partly taken", "अधूरा", "Adhura")}
            {" "}({k === "none" ? data.pending.length : k === "elsewhere" ? data.elsewhere.length : data.partial.length})
          </button>
        ))}
      </div>
      <div style={{ marginBottom: "10px" }}>
        <ScanStatus fps={fps_id} month={month} year={year} onFound={changed} />
      </div>
      {tab === "elsewhere" && (
        <p style={{ fontSize: "11px", color: "var(--nm-text-faint)", marginBottom: "8px" }}>
          {L("Your Baaki cards that took ration at another shop. Badge: Scan = found in a nearby shop's list, ePoS ✓ = from card details, Manual = marked by you.",
             "आपके बाकी कार्ड जिन्होंने दूसरी दुकान से राशन लिया। Scan = पास की दुकान की सूची में मिला, ePoS ✓ = कार्ड विवरण से, Manual = आपने चुना।",
             "Aapke Baaki card jinhone dusri dukaan se ration liya. Scan = paas ki dukaan ki list mein mila, ePoS ✓ = card details se, Manual = aapne chuna.")}
        </p>
      )}
      {tab === "partial" && (
        <p style={{ fontSize: "11px", color: "var(--nm-text-faint)", marginBottom: "8px" }}>
          {L("Shows cards whose full details you loaded and that still have ration left.", "उन कार्ड के लिए जिनका पूरा विवरण लोड किया है और राशन बाकी है।", "Un card ke liye jinki poori details load ki hain aur ration baaki hai.")}
        </p>
      )}

      <div style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
        <input className="nm-input" type="search" placeholder={t.rcSearch} value={filter} onChange={e => setFilter(e.target.value)}
          style={{ flex: 1, minWidth: 0, fontSize: "13px", padding: "9px 12px" }} />
        <SizePicker size={size} onChange={setSize} />
        <button onClick={downloadCSV} className="nm-btn-secondary" style={{ padding: "9px 10px", fontSize: "12px", flexShrink: 0 }}>CSV</button>
      </div>

      {items.length > 0 && (
        <button onClick={shareList} className="nm-btn-whatsapp" style={{ width: "100%", padding: "10px", fontSize: "13px", marginBottom: "10px" }}>
          {L("Share this list on WhatsApp", "यह सूची WhatsApp पर भेजें", "Ye list WhatsApp par bhejein")}
        </button>
      )}

      <p style={{ fontSize: "11px", color: "var(--nm-text-faint)", marginBottom: "8px" }}>
        {q ? `${filtered.length} ${L("found", "मिले", "mile")}` : `${items.length} ${L("cards", "कार्ड", "card")}`}
        {" · "}{L("Tap a card for details", "विवरण के लिए कार्ड दबाएं", "Details ke liye card dabayein")}
      </p>

      <CardList
        withActions={tab !== "elsewhere"}
        headers={[t.colHash, t.colCardNumber, tab === "elsewhere" ? L("Shop · date", "दुकान · तारीख", "Dukaan · tareekh") : showNames ? L("Name", "नाम", "Naam") : "", t.colScheme]}
        empty={items.length === 0 ? (tab === "none" ? t.sabhi : tab === "elsewhere" ? L("None found at other shops yet", "अभी दूसरी दुकान पर कोई नहीं मिला", "Abhi dusri dukaan par koi nahi mila") : L("No partly-taken cards found", "कोई अधूरा कार्ड नहीं", "Koi adhura card nahi")) : t.noRecord}
        rows={pageRows.map((r, i) => ({
          key: r.rc_number,
          n: start + i + 1,
          card: r.rc_number,
          badge: r.elsewhere && tab !== "none" ? <Badge>{srcLabel(r.elsewhere.source)}</Badge>
            : r.manual_conflict ? <Badge tone="orange">⚠</Badge>
            : r.partial ? <Badge tone="orange">{L("Part", "अधूरा", "Adhura")}</Badge> : undefined,
          middle: r.elsewhere && tab !== "none"
            ? [r.elsewhere.other_fps ? `…${r.elsewhere.other_fps.slice(-5)}` : "", r.elsewhere.date ? shortDate(r.elsewhere.date) : ""].filter(Boolean).join(" · ") || "—"
            : showNames ? r.member_name : "",
          scheme: r.scheme,
          actions: <ContactIcons phone={r.phone} rc={r.rc_number} name={r.member_name} month={month} year={year} shop={shop} onAdd={() => setAddFor(r)} />,
          onClick: () => setOpen(r),
        }))}
      />
      <PageButtons page={page} size={size} total={filtered.length} onPage={setPage} />

      {addFor && (
        <Sheet title={L("Add mobile number", "मोबाइल नंबर जोड़ें", "Mobile number jodein")} onClose={() => setAddFor(null)}>
          <PhoneEditor fps={fps_id} rc={addFor.rc_number} name={addFor.member_name} onDone={() => { setAddFor(null); changed() }} />
        </Sheet>
      )}
      {open && (
        <RcSheet fps={fps_id} rc={open.rc_number} scheme={open.scheme} month={month} year={year} name={open.member_name} shop={shop} item={open}
          onClose={() => setOpen(null)} onChanged={changed} />
      )}
    </div>
  )
}
