"use client"
import { useEffect, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import StatCards from "@/components/StatCards"
import DayWiseChart from "@/components/DayWiseChart"
import TrendChart from "@/components/TrendChart"
import SchemePieChart from "@/components/SchemePieChart"
import DistributedList from "@/components/DistributedList"
import BaakiList from "@/components/BaakiList"
import MonthPicker from "@/components/MonthPicker"
import TopBar, { BarButton } from "@/components/TopBar"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import { startScan, subscribeScan } from "@/lib/scan"
import { useFpsId, useMonthParam, dashboardUrl } from "@/lib/useFpsId"
import type { Dealer, Stats, SchemeSplit, StockRegister, TrendPoint } from "@/lib/types"
import {
  fetchDealer, fetchStats, fetchDayWise, fetchTrends, fetchSchemeSplit, getSavedStockRegister, refreshMonth, PortalDownError,
} from "@/lib/api"

export default function DashboardPage() {
  const fps_id = useFpsId()
  const [month, year] = useMonthParam()
  const router = useRouter()
  const { lang, t } = useLang()
  const L = useL()

  const [activeTab, setActiveTab] = useState<"distributed" | "pending">("distributed")
  const [dealer, setDealer] = useState<Dealer | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [daywise, setDaywise] = useState<{ date: string; count: number }[]>([])
  const [trends, setTrends] = useState<TrendPoint[]>([])
  const [scheme, setScheme] = useState<SchemeSplit | null>(null)
  const [stock, setStock] = useState<StockRegister | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<"" | "down" | string>("")
  const [reloadKey, setReloadKey] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    setError("")
    try {
      const d = await fetchDealer(fps_id)
      setDealer(d)
      // Mila first (this month only); Baaki needs older months and fills in after.
      setStats(await fetchStats(fps_id, month, year, true))
      const [dw, sc, st] = await Promise.all([
        fetchDayWise(fps_id, month, year),
        fetchSchemeSplit(fps_id, month, year),
        getSavedStockRegister(fps_id, month, year),
      ])
      setDaywise(dw.data || [])
      setScheme(sc)
      setStock(st ?? null)
      setLoading(false)
      setStats(await fetchStats(fps_id, month, year))
      // Older months for the trend chart come from saved copies (or are fetched once).
      fetchTrends(fps_id, 6, month, year).then(tr => setTrends(tr.trends || [])).catch(() => {})
      // Then check the other shops of the block in the background.
      void startScan(fps_id, month, year)
    } catch (e) {
      setError(e instanceof PortalDownError ? "down" : e instanceof Error ? e.message : "Something went wrong")
      setLoading(false)
    }
  }, [fps_id, month, year])

  useEffect(() => { setLoading(true); load() }, [load])

  // When the other-shop check finishes, update the Baaki numbers.
  useEffect(() => subscribeScan(p => {
    if (p.fps !== fps_id || p.month !== month || p.year !== year || p.running || !p.found) return
    fetchStats(fps_id, month, year).then(setStats).catch(() => {})
  }), [fps_id, month, year])

  async function refresh() {
    setRefreshing(true)
    try {
      await refreshMonth(fps_id, month, year)
    } catch (e) {
      log.warn("dashboard", "Refresh failed", e)
    }
    await load()
    setReloadKey(k => k + 1)
    setRefreshing(false)
    void startScan(fps_id, month, year, true)
  }

  function changeMonth(m: number, y: number) {
    router.replace(dashboardUrl(fps_id, "", m, y))
  }

  const monthLabel = `${mName(month, lang)} ${year}`
  const shopName = dealer?.del_name || fps_id
  const bar = (
    <TopBar fps={fps_id} fallback="/" title={shopName} subtitle={dealer ? `${dealer.dist_name} · ${dealer.afso_name}` : fps_id}
      right={<>
        <BarButton onClick={refresh} label={L("Refresh from ePoS", "ePoS से ताज़ा करें", "ePoS se refresh")} disabled={refreshing || loading}>
          <span style={{ display: "inline-block", animation: refreshing ? "spin 1s linear infinite" : undefined }}>🔄</span>
        </BarButton>
        <span style={{ marginLeft: "6px" }}><MonthPicker month={month} year={year} onChange={changeMonth} /></span>
      </>} />
  )

  if (loading) return <>{bar}<LoadingScreen /></>
  if (error === "down") {
    return (
      <div className="nm-surface min-h-screen">
        {bar}
        <div style={{ maxWidth: "480px", margin: "24px auto", padding: "0 16px" }}>
          <div className="nm-raised" style={{ padding: "20px", textAlign: "center" }}>
            <div style={{ fontSize: "32px", marginBottom: "8px" }}>🔴</div>
            <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "6px" }}>
              {L(`ePoS is not responding and there is no saved data for ${monthLabel}.`, `ePoS अभी बंद है और ${monthLabel} का कोई सेव डेटा नहीं है।`, `ePoS abhi band hai aur ${monthLabel} ka koi saved data nahi hai.`)}
            </p>
            <p style={{ fontSize: "12px", color: "var(--nm-text-muted)", marginBottom: "14px" }}>{L("Please try again after a while.", "थोड़ी देर बाद कोशिश करें।", "Thodi der baad try karein.")}</p>
            <button onClick={() => { setLoading(true); load() }} className="nm-btn-primary" style={{ padding: "10px 22px", fontSize: "14px" }}>{L("Try again", "फिर कोशिश करें", "Phir try karein")}</button>
          </div>
        </div>
      </div>
    )
  }
  if (error) return <ErrorScreen error={error} onBack={() => router.push("/")} />

  const f = stats?.freshness
  const when = f?.fetched_at ? new Date(f.fetched_at) : null
  const whenText = when ? `${when.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : ""

  return (
    <div className="nm-surface min-h-screen">
      {bar}

      {f?.status === "saved" ? (
        <div className="nm-stale">
          <span>🟡</span>
          <span>{L(`Could not connect to ePoS. Showing saved data: last saved ${whenText}`, `ePoS से कनेक्ट नहीं हुआ। पुराना डेटा दिखा रहे हैं: आखिरी बार ${whenText}`, `ePoS se connect nahi hua. Purana data dikha rahe hain: last saved ${whenText}`)}</span>
          <button onClick={refresh} disabled={refreshing} style={{ marginLeft: "auto", textDecoration: "underline", background: "none", border: "none", cursor: "pointer", fontSize: "12px", color: "#856404", fontWeight: 600, whiteSpace: "nowrap" }}>
            {t.refresh} →
          </button>
        </div>
      ) : when && (
        <p style={{ textAlign: "center", fontSize: "11px", color: "var(--nm-text-faint)", padding: "8px 0 0" }}>
          🟢 {L("Updated", "अपडेट", "Updated")} {whenText}
        </p>
      )}

      <div style={{ maxWidth: "900px", margin: "0 auto", padding: "12px 14px 16px", display: "flex", flexDirection: "column", gap: "14px" }}>
        <StatCards stats={stats} onBaakiClick={() => { setActiveTab("pending"); listRef.current?.scrollIntoView({ behavior: "smooth" }) }} />

        {/* Quick links */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          <QuickLink href={dashboardUrl(fps_id, "pending", month, year)} icon="⏳" title={t.pendingList}
            sub={`${stats?.baaki ?? "..."} ${t.cardsBaaki}`} />
          <QuickLink href={dashboardUrl(fps_id, "stock", month, year)} icon="🌾" title={t.stockRegister}
            sub={stock
              ? `${L("Left", "बचा", "Bacha")}: ${L("Wheat", "गेहूं", "Gehu")} ${fmtKg(stock.wheat_left)} · ${L("Rice", "चावल", "Chawal")} ${fmtKg(stock.rice_left)}`
              : L("Tap to load from ePoS", "ePoS से लोड करने के लिए दबाएं", "ePoS se load karne ke liye dabayein")} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <DayWiseChart data={daywise} month={month} year={year} />
          <div className="chart-pair">
            <SchemePieChart scheme={scheme} />
            <TrendChart trends={trends} />
          </div>
        </div>

        <div ref={listRef} className="nm-raised-sm" style={{ overflow: "hidden" }}>
          <div style={{ padding: "12px 14px 0" }}>
            <div className="nm-tab-bar">
              {(["distributed", "pending"] as const).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={tab === activeTab ? "nm-tab-active" : "nm-tab-inactive"}
                  style={{ flex: 1, padding: "8px 6px", fontSize: "12px", border: "none", background: "transparent", cursor: "pointer", fontWeight: tab === activeTab ? 700 : 500 }}>
                  {tab === "distributed" ? `${t.tabMila} (${stats?.mila_cards ?? 0})` : `${t.tabBaaki} (${stats?.baaki ?? 0})`}
                </button>
              ))}
            </div>
          </div>
          <div style={{ padding: "12px 14px 14px" }}>
            {activeTab === "distributed" ? (
              <DistributedList fps_id={fps_id} month={month} year={year} shop={shopName} reloadKey={reloadKey} />
            ) : (
              <>
                <BaakiList fps_id={fps_id} month={month} year={year} shop={shopName} reloadKey={reloadKey} />
                <Link href={dashboardUrl(fps_id, "pending", month, year)} style={{ display: "block", textAlign: "center", marginTop: "12px", fontSize: "12px", color: "var(--nm-green)", fontWeight: 600 }}>
                  {t.fullPendingList}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const fmtKg = (n: number) => `${Math.round(n).toLocaleString("en-IN")} kg`

function QuickLink({ href, icon, title, sub }: { href: string; icon: string; title: string; sub: string }) {
  return (
    <Link href={href} className="nm-raised-sm" style={{ padding: "12px", display: "flex", alignItems: "center", gap: "10px", textDecoration: "none" }}>
      <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "var(--nm-bg)", boxShadow: "inset 3px 3px 6px var(--nm-shadow-dark), inset -3px -3px 6px var(--nm-shadow-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", flexShrink: 0 }}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <p style={{ fontWeight: 700, fontSize: "13px", color: "var(--nm-text)" }}>{title}</p>
        <p style={{ fontSize: "11px", color: "var(--nm-text-muted)" }}>{sub}</p>
      </div>
      <span style={{ marginLeft: "auto", fontSize: "12px", color: "var(--nm-green)", fontWeight: 700 }}>→</span>
    </Link>
  )
}

function LoadingScreen() {
  const { t } = useLang()
  return (
    <div className="nm-surface min-h-screen" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: "#e8ecf1", boxShadow: "8px 8px 16px #c5cad3, -8px -8px 16px #ffffff", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontSize: "28px" }}>🌾</div>
        <p style={{ color: "var(--nm-text-muted)", fontWeight: 600 }}>{t.loadingData}</p>
        <p style={{ color: "var(--nm-text-faint)", fontSize: "12px", marginTop: "4px" }}>{t.firstTimeSlow}</p>
      </div>
    </div>
  )
}

function ErrorScreen({ error, onBack }: { error: string; onBack: () => void }) {
  const { t } = useLang()
  return (
    <div className="nm-surface min-h-screen" style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
      <div className="nm-raised-lg" style={{ padding: "32px 24px", maxWidth: "400px", width: "100%", textAlign: "center" }}>
        <div style={{ fontSize: "36px", marginBottom: "14px" }}>❌</div>
        <h2 style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "8px" }}>{t.errorTitle}</h2>
        <p style={{ fontSize: "13px", color: "var(--nm-text-muted)", marginBottom: "20px" }}>{error}</p>
        <button onClick={onBack} className="nm-btn-primary" style={{ padding: "11px 24px", fontSize: "14px" }}>
          {t.wapasJao}
        </button>
      </div>
    </div>
  )
}
