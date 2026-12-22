"use client"
import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { useFpsId, useMonthParam, dashboardUrl } from "@/lib/useFpsId"
import type { Dealer, MasterStatus, PendingList } from "@/lib/types"
import BaakiList from "@/components/BaakiList"
import MonthPicker from "@/components/MonthPicker"
import ScanButton from "@/components/ScanButton"
import TopBar from "@/components/TopBar"
import { prevMonth } from "@/lib/logic"
import { baseMonths } from "@/lib/prefs"
import { log } from "@/lib/log"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { fetchDealer, fetchPendingList, fetchMasterStatus, uploadMaster } from "@/lib/api"

export default function PendingPage() {
  const fps_id = useFpsId()
  const [month, year] = useMonthParam()
  const router = useRouter()
  const { lang, t } = useLang()
  const L = useL()

  const [dealer, setDealer] = useState<Dealer | null>(null)
  const [masterStatus, setMasterStatus] = useState<MasterStatus | null>(null)
  const [pending, setPending] = useState<PendingList | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState("")
  const [tick, setTick] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchDealer(fps_id).then(setDealer).catch(() => {})
    fetchMasterStatus(fps_id).then(setMasterStatus).catch(() => {})
  }, [fps_id])

  useEffect(() => {
    setPending(null)
    fetchPendingList(fps_id, month, year)
      .then(setPending)
      .catch(e => log.error("pending", "Could not load Baaki summary", e))
  }, [fps_id, month, year, masterStatus?.total, masterStatus?.uploaded_at, tick])

  const n = pending ? (pending.source === "registered" ? 0 : baseMonths(pending.source)) : 3
  const historyMonths = (() => {
    const out: string[] = []
    let [m, y] = [month, year]
    for (let i = 0; i < n; i++) { [m, y] = prevMonth(m, y); out.unshift(mName(m, lang).slice(0, 3)) }
    return out.join("/")
  })()

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadMsg("")
    try {
      const res = await uploadMaster(fps_id, file)
      setUploadMsg(`✅ ${res.added} new, ${res.updated} updated, ${res.unchanged} unchanged` +
        (res.duplicates_in_file ? ` (${res.duplicates_in_file} repeated rows in file skipped)` : "") +
        ` — total ${res.total}`)
      setMasterStatus(await fetchMasterStatus(fps_id))
    } catch (err) {
      setUploadMsg(`❌ Upload failed: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  const shop = dealer?.del_name || fps_id
  const tile = (label: string, value: number | string, color: string) => (
    <div className="nm-raised-sm" style={{ padding: "12px", textAlign: "center" }}>
      <p style={{ fontSize: "9px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "var(--nm-text-muted)", marginBottom: "3px" }}>{label}</p>
      <p style={{ fontSize: "24px", fontWeight: 800, color }}>{value}</p>
    </div>
  )

  return (
    <div className="nm-surface min-h-screen" style={{ paddingBottom: "24px" }}>
      <TopBar fps={fps_id} fallback={dashboardUrl(fps_id, "", month, year)} title={t.pendingListNav} subtitle={shop}
        right={<MonthPicker month={month} year={year} onChange={(m, y) => router.replace(dashboardUrl(fps_id, "pending", m, y))} />} />

      <div style={{ maxWidth: "760px", margin: "0 auto", padding: "16px 14px", display: "flex", flexDirection: "column", gap: "14px" }}>
        {pending && pending.list_available && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
            {tile(pending.source === "registered" ? L("In list", "सूची में", "List mein") : L("Unique RC", "अलग RC", "Unique RC"), pending.base_total, "var(--nm-text)")}
            {tile(t.statMila, pending.distributed, "#2d6a4f")}
            {tile(t.statBaaki, pending.pending.length, "#c05621")}
          </div>
        )}

        <div className="nm-flat" style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "14px" }}>{pending?.source === "registered" ? "📂" : "🔄"}</span>
          <div style={{ flex: 1 }}>
            {pending?.source === "registered" ? (
              <>
                <p style={{ fontSize: "12px", fontWeight: 600, color: "var(--nm-text)" }}>{L("Counted against your uploaded list", "आपकी अपलोड की गई सूची से गिना", "Aapki upload ki hui list se gina")}</p>
                <p style={{ fontSize: "10px", color: "var(--nm-text-muted)" }}>{masterStatus?.has_master ? `${masterStatus.total} RC · ${masterStatus.uploaded_at?.slice(0, 10)}` : L("No list uploaded yet", "अभी कोई सूची नहीं", "Abhi koi list nahi")}</p>
              </>
            ) : (
              <>
                <p style={{ fontSize: "12px", fontWeight: 600, color: "var(--nm-text)" }}>{L(`Counted from the last ${n} months`, `पिछले ${n} महीने से गिना`, `Pichhle ${n} mahine se gina`)}</p>
                <p style={{ fontSize: "10px", color: "var(--nm-text-muted)" }}>{historyMonths} {L("unique RC − this month's Mila = Baaki", "के अलग RC − इस महीने के मिला = बाकी", "ke unique RC − is mahine ke Mila = Baaki")}</p>
              </>
            )}
            <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", marginTop: "2px" }}>{L("Change in ⚙ Settings", "⚙ सेटिंग्स में बदलें", "⚙ Settings mein badlein")}</p>
          </div>
          <label className="nm-badge-green" style={{ cursor: "pointer", fontSize: "10px" }}>
            {masterStatus?.has_master ? t.updateCsv : "CSV Upload"}
            <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={handleUpload} disabled={uploading} />
          </label>
        </div>
        <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", marginTop: "-8px", paddingLeft: "4px" }}>
          {L("CSV columns: rc_number, name, mobile (mobile numbers stay on this phone)", "CSV कॉलम: rc_number, name, mobile (नंबर सिर्फ इस फ़ोन में रहेंगे)", "CSV columns: rc_number, name, mobile (number sirf is phone mein rahenge)")}
        </p>
        {uploadMsg && <p style={{ fontSize: "12px", paddingLeft: "4px" }}>{uploadMsg}</p>}

        <div className="nm-raised" style={{ padding: "14px" }}>
          <ScanButton fps={fps_id} month={month} year={year} disabled={!pending?.list_available} />
          <BaakiList fps_id={fps_id} month={month} year={year} shop={shop} onChanged={() => setTick(x => x + 1)}
            reloadKey={`${masterStatus?.total}|${masterStatus?.uploaded_at}`} />
        </div>
      </div>
    </div>
  )
}
