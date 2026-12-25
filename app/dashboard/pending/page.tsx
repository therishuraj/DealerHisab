"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useFpsId, useMonthParam, dashboardUrl } from "@/lib/useFpsId"
import type { Dealer, MasterStatus, PendingList } from "@/lib/types"
import BaakiList from "@/components/BaakiList"
import MonthPicker from "@/components/MonthPicker"
import RcListUpload from "@/components/RcListUpload"
import ScanButton from "@/components/ScanButton"
import TopBar from "@/components/TopBar"
import { prevMonth } from "@/lib/logic"
import { baseMonths } from "@/lib/prefs"
import { log } from "@/lib/log"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { fetchDealer, fetchPendingList, fetchMasterStatus } from "@/lib/api"

export default function PendingPage() {
  const fps_id = useFpsId()
  const [month, year] = useMonthParam()
  const router = useRouter()
  const { lang, t } = useLang()
  const L = useL()

  const [dealer, setDealer] = useState<Dealer | null>(null)
  const [masterStatus, setMasterStatus] = useState<MasterStatus | null>(null)
  const [pending, setPending] = useState<PendingList | null>(null)
  const [tick, setTick] = useState(0)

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

  const listChanged = () => { fetchMasterStatus(fps_id).then(setMasterStatus).catch(() => {}) }
  // What Baaki is counted from: the uploaded list, the last months, or both.
  const usesList = !!pending && (pending.source === "registered" || pending.list_used > 0)
  const onlyList = !!pending && (pending.source === "registered" || (pending.list_used > 0 && pending.old_numbers >= n))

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
          <div style={{ display: "grid", gridTemplateColumns: usesList ? "1fr 1fr" : "1fr 1fr 1fr", gap: "10px" }}>
            {tile(onlyList ? L("In list", "सूची में") : L("Unique RC", "अलग RC"), pending.base_total, "var(--nm-text)")}
            {usesList ? tile(L("Came to you", "आपसे लिया"), pending.came, "#2d6a4f") : tile(t.statMila, pending.distributed, "#2d6a4f")}
            {usesList && tile(L("Other shop", "दूसरी दुकान से लिया"), pending.elsewhere.length, "#1e40af")}
            {tile(t.statBaaki, pending.pending.length, "#c05621")}
          </div>
        )}

        <div className="nm-flat" style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "14px" }}>{onlyList ? "📂" : "🔄"}</span>
          <div style={{ flex: 1 }}>
            {onlyList ? (
              <>
                <p style={{ fontSize: "12px", fontWeight: 600, color: "var(--nm-text)" }}>{L("Counted from your uploaded list", "आपकी अपलोड की गई सूची से गिना")}</p>
                <p style={{ fontSize: "10px", color: "var(--nm-text-muted)" }}>{masterStatus?.has_master ? L("Your list − came to you − other shop = Baaki", "आपकी सूची − आपसे लिया − दूसरी दुकान = बाकी") : L("No list uploaded yet", "अभी कोई सूची नहीं")}</p>
              </>
            ) : usesList ? (
              <>
                <p style={{ fontSize: "12px", fontWeight: 600, color: "var(--nm-text)" }}>{L(`Counted from your list and the last ${n} months`, `आपकी सूची और पिछले ${n} महीने से गिना`)}</p>
                <p style={{ fontSize: "10px", color: "var(--nm-text-muted)" }}>{L("Each RC counts once", "हर RC एक बार गिना जाता है")}</p>
              </>
            ) : pending && !pending.list_available ? (
              <p style={{ fontSize: "12px", fontWeight: 600, color: "var(--nm-text)" }}>{L("Baaki needs your RC list this month", "इस महीने बाकी के लिए आपकी RC सूची चाहिए")}</p>
            ) : (
              <>
                <p style={{ fontSize: "12px", fontWeight: 600, color: "var(--nm-text)" }}>{L(`Counted from the last ${n} months`, `पिछले ${n} महीने से गिना`)}</p>
                <p style={{ fontSize: "10px", color: "var(--nm-text-muted)" }}>{historyMonths} {L("unique RC − this month's Mila = Baaki", "के अलग RC − इस महीने के मिला = बाकी")}</p>
              </>
            )}
            <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", marginTop: "2px" }}>{L("Change in ⚙ Settings", "⚙ सेटिंग्स में बदलें")}</p>
          </div>
        </div>

        <RcListUpload key={fps_id} fps={fps_id} status={masterStatus} notListed={pending?.not_listed ?? []} onChanged={listChanged} />

        <div className="nm-raised" style={{ padding: "14px" }}>
          <ScanButton fps={fps_id} month={month} year={year} disabled={!pending?.list_available} />
          <BaakiList fps_id={fps_id} month={month} year={year} shop={shop} onChanged={() => setTick(x => x + 1)}
            reloadKey={`${masterStatus?.total}|${masterStatus?.uploaded_at}`} />
        </div>
      </div>
    </div>
  )
}
