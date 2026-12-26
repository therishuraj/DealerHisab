"use client"
// Baaki cards, in two tabs: took ration nowhere, and took it at another shop.
// Everything is on this one screen: the RC list upload, the button that moves
// other-shop cards out of Baaki, search, and the cards.
// Call / WhatsApp icons show when a number is saved for that card — one
// person at a time, the dealer presses call/send. Tap a card for details.
import { useCallback, useEffect, useMemo, useState } from "react"
import { fetchMasterStatus, fetchPendingList } from "@/lib/api"
import { useLang } from "@/lib/LanguageContext"
import { mName, mShort } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import { prevMonth } from "@/lib/logic"
import { baseMonths } from "@/lib/prefs"
import type { MasterStatus, PendingItem, PendingList } from "@/lib/types"
import CardList, { Badge, shortDate } from "./CardList"
import CsvButton from "./CsvButton"
import Icon from "./Icon"
import ListScroll from "./ListScroll"
import OldNumbers from "./OldNumbers"
import RcListUpload, { type UploadResult } from "./RcListUpload"
import ScanButton from "./ScanButton"
import ScanStatus from "./ScanStatus"
import { ContactIcons, PhoneEditor, WaIcon } from "./Contact"
import RcSheet from "./RcSheet"
import SearchBox from "./SearchBox"
import Sheet from "./Sheet"


export default function BaakiList({ fps_id, month, year, shop, reloadKey, onChanged }: {
  fps_id: string; month: number; year: number; shop: string; reloadKey?: unknown; onChanged?: () => void
}) {
  const { lang, t } = useLang()
  const L = useL()
  const [data, setData] = useState<PendingList | null>(null)
  const [failed, setFailed] = useState(false)
  const [list, setList] = useState<MasterStatus | null>(null)
  const [uploaded, setUploaded] = useState<UploadResult | null>(null)
  const [tab, setTab] = useState<"none" | "elsewhere">("none")
  const [filter, setFilter] = useState("")
  const [open, setOpen] = useState<PendingItem | null>(null)
  const [addFor, setAddFor] = useState<PendingItem | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => { setData(null); setTab("none"); setUploaded(null) }, [fps_id, month, year])
  useEffect(() => {
    let stop = false
    setFailed(false)
    Promise.all([fetchPendingList(fps_id, month, year), fetchMasterStatus(fps_id)])
      .then(([d, m]) => { if (!stop) { setData(d); setList(m) } })
      .catch(e => { log.error("baaki", "Could not build Baaki list", e); if (!stop) setFailed(true) })
    return () => { stop = true }
  }, [fps_id, month, year, reloadKey, tick])

  const changed = useCallback(() => { setTick(x => x + 1); onChanged?.() }, [onChanged])

  const items = useMemo(() => (tab === "none" ? data?.pending : data?.elsewhere) ?? [], [data, tab])
  const q = filter.trim().toLowerCase()
  const filtered = useMemo(
    () => items.filter(r => !q || r.rc_number.includes(q) || r.member_name.toLowerCase().includes(q) || (r.phone ?? "").includes(q)),
    [items, q],
  )
  const name = (r: PendingItem) => (r.member_name && r.member_name !== "—" ? r.member_name : "")
  /** Where and when a card took ration at another shop: "Shop …90001 · 15 Dec". */
  const where = (r: PendingItem) => [
    r.elsewhere?.other_fps && `${L("Shop", "दुकान")} …${r.elsewhere.other_fps.slice(-5)}`,
    r.elsewhere?.date && shortDate(r.elsewhere.date),
    r.elsewhere?.source === "manual" && L("marked by you", "आपने चुना"),
  ].filter(Boolean).join(" · ")

  function csvLines() {
    const q2 = (v: string) => `"${v.replace(/"/g, '""')}"`
    return ["RC Number,Scheme,Name,Mobile", ...items.map(r => [r.rc_number, r.scheme, r.member_name, r.phone ?? ""].map(q2).join(","))]
  }

  /** Share the list (not messages to people) in one chat the dealer chooses. */
  function shareList() {
    const rows = items.slice(0, 20).map((r, i) => `${i + 1}. ${r.rc_number}${r.scheme ? ` (${r.scheme})` : ""}`).join("\n")
    const msg = [
      `📋 *${t.waPendingList} ${mName(month, lang)} ${year}*`, `🏪 ${shop}`, ``, `${t.waBaaki}: ${items.length}`,
      rows ? `\n*${t.waBaakiCards20}*\n${rows}` : "",
      items.length > 20 ? `\n${t.waMorePre} ${items.length - 20} ${t.waMorePost}` : "",
    ].filter(Boolean).join("\n")
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank")
  }

  if (data === null) {
    return (
      <p style={{ textAlign: "center", padding: "28px 0", color: "var(--nm-text-faint)", fontSize: "16px" }}>
        {failed ? L("Could not load the Pending list. Please try again after a while.", "बाकी सूची लोड नहीं हुई। थोड़ी देर बाद कोशिश करें।") : t.loading}
      </p>
    )
  }

  // "Not in my list" only matters when Baaki is counted from the uploaded list alone.
  const upload = <RcListUpload key={fps_id} fps={fps_id} status={list} needed={!data.list_available} notListed={data.source === "registered" ? data.not_listed : []}
    done={uploaded} onDone={setUploaded} onChanged={changed} />

  if (!data.list_available) {
    return (
      <ListScroll label={t.tabBaaki}>
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {data.old_numbers ? <OldNumbers base={data.source} /> : (
            <div className="nm-note">
              {L("Pending is set to count from your RC list, but no list is saved on this phone. Upload it here, or choose 3 or 6 months in Settings.",
                 "बाकी को आपकी RC सूची से गिनना चुना है, पर इस फ़ोन में कोई सूची नहीं है। यहीं सूची अपलोड करें, या सेटिंग्स में 3 या 6 महीने चुनें।")}
            </div>
          )}
          {upload}
        </div>
      </ListScroll>
    )
  }

  const n = baseMonths(data.source)
  const months: string[] = []
  let [m, y] = [month, year]
  for (let i = 0; i < n - data.old_numbers; i++) { [m, y] = prevMonth(m, y); months.unshift(mShort(m, lang)) }
  const from = data.source === "registered" || !months.length
    ? L("Counted from your RC list", "आपकी RC सूची से गिना")
    : data.list_used
    ? L(`Counted from your RC list and ${months.join(", ")}`, `आपकी RC सूची और ${months.join(", ")} से गिना`)
    : L(`Counted from cards that came in ${months.join(", ")}`, `${months.join(", ")} में आए कार्ड से गिना`)

  return (
    <>
      <div className="nm-tab-bar" style={{ marginBottom: "10px" }}>
        {(["none", "elsewhere"] as const).map(k => (
          <button key={k} onClick={() => setTab(k)} className={k === tab ? "nm-tab-active" : "nm-tab-inactive"} aria-pressed={k === tab}
            style={{ flex: 1, padding: "8px 4px", fontSize: "14px", lineHeight: 1.3, cursor: "pointer" }}>
            {k === "elsewhere" ? L("Taken at other shop", "दूसरी दुकान से लिया")
              // Until the other shops are checked, the app only knows that they did not come here.
              : data.checked ? L("Taken nowhere", "कहीं नहीं लिया") : L("Not from you", "आपसे नहीं लिया")}
            {" "}({k === "none" ? data.pending.length : data.elsewhere.length})
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
        <SearchBox placeholder={t.rcSearch} value={filter} onChange={setFilter} />
        <CsvButton name={`${tab === "none" ? L("pending", "baaki") : "dusri_dukaan"}_${fps_id}_${month}_${year}.csv`} lines={csvLines} disabled={!items.length} />
        <button onClick={shareList} disabled={!items.length} className="nm-btn-whatsapp" aria-label={L("Share this list on WhatsApp", "यह सूची WhatsApp पर भेजें")}
          style={{ width: "46px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><WaIcon size={23} /></button>
      </div>

      <ListScroll label={t.tabBaaki}>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "10px" }}>
          {tab === "none" && upload}
          {tab === "none" && data.pending.length > 0 && <ScanButton fps={fps_id} month={month} year={year} again={data.checked} />}
          <ScanStatus fps={fps_id} month={month} year={year} checked={data.checked} onFound={changed} />
          <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", lineHeight: 1.5 }}>
            {q ? `${filtered.length} ${L("found", "मिले")}` : tab === "none" ? from
              : L("These cards took ration at another shop", "इन कार्ड ने दूसरी दुकान से राशन ले लिया")}
            {" · "}{L("Tap a card for details", "विवरण के लिए कार्ड दबाएं")}
          </p>
        </div>

        <CardList
          withActions={tab === "none"}
          headers={[t.colHash, t.colCardNumber, "", t.colScheme]}
          empty={items.length > 0 ? t.noRecord : tab === "none" ? t.sabhi
            : data.checked ? L("None found at other shops", "दूसरी दुकान पर कोई नहीं मिला")
            : L("Not checked yet. Press the button in the first tab.", "अभी जाँच नहीं हुई। पहले टैब में बटन दबाएं।")}
          rows={filtered.map((r, i) => ({
            key: r.rc_number,
            n: i + 1,
            card: r.rc_number,
            sub: [name(r), tab === "elsewhere" && where(r)].filter(Boolean).join(" · "),
            badge: r.partial ? <Badge>{L("Ration left", "अधूरा")}</Badge> : r.manual_conflict ? <Badge><Icon name="warn" size={15} /></Badge> : undefined,
            scheme: r.scheme,
            actions: <ContactIcons phone={r.phone} rc={r.rc_number} name={r.member_name} month={month} year={year} shop={shop} onAdd={() => setAddFor(r)} />,
            onClick: () => setOpen(r),
          }))}
        />
      </ListScroll>

      {addFor && (
        <Sheet title={L("Add mobile number", "मोबाइल नंबर जोड़ें")} onClose={() => setAddFor(null)}>
          <PhoneEditor fps={fps_id} rc={addFor.rc_number} name={addFor.member_name} onDone={() => { setAddFor(null); changed() }} />
        </Sheet>
      )}
      {open && (
        <RcSheet fps={fps_id} rc={open.rc_number} scheme={open.scheme} month={month} year={year} name={open.member_name} shop={shop} item={open}
          onClose={() => setOpen(null)} onChanged={changed} />
      )}
    </>
  )
}
