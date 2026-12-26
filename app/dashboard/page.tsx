"use client"
import { useEffect, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import StatCards from "@/components/StatCards"
import DayWiseChart from "@/components/DayWiseChart"
import TrendChart from "@/components/TrendChart"
import DistributedList from "@/components/DistributedList"
import BaakiList from "@/components/BaakiList"
import MonthPicker from "@/components/MonthPicker"
import TopBar, { RefreshButton } from "@/components/TopBar"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { log } from "@/lib/log"
import { subscribeScan } from "@/lib/scan"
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
      fetchTrends(fps_id, 4, month, year).then(tr => setTrends(tr.trends || [])).catch(() => {})
    } catch (e) {
      setError(e instanceof PortalDownError ? "down" : e instanceof Error ? e.message : "Something went wrong")
      setLoading(false)
    }
  }, [fps_id, month, year])

  useEffect(() => { setLoading(true); load() }, [load])

  const updateStats = useCallback(() => {
    fetchStats(fps_id, month, year).then(setStats).catch(e => log.warn("dashboard", "Numbers not updated", e))
  }, [fps_id, month, year])

  // When the other-shop check finishes, update the Baaki numbers.
  useEffect(() => subscribeScan(p => {
    if (p.fps === fps_id && p.month === month && p.year === year && !p.running) updateStats()
  }), [fps_id, month, year, updateStats])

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
  }

  function changeMonth(m: number, y: number) {
    router.replace(dashboardUrl(fps_id, "", m, y))
  }

  const monthLabel = `${mName(month, lang)} ${year}`
  const shopName = dealer?.del_name || fps_id
  const bar = (
    <TopBar fps={fps_id} title={shopName} subtitle={dealer ? `${dealer.dist_name} · ${dealer.afso_name}` : fps_id}
      right={<>
        <RefreshButton onClick={refresh} busy={refreshing} disabled={loading} />
        <MonthPicker month={month} year={year} onChange={changeMonth} />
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
            <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "6px" }}>
              {L(`ePoS is not responding and there is no saved data for ${monthLabel}.`, `ePoS अभी बंद है और ${monthLabel} का कोई सेव डेटा नहीं है।`)}
            </p>
            <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", marginBottom: "14px" }}>{L("Please try again after a while.", "थोड़ी देर बाद कोशिश करें।")}</p>
            <button onClick={() => { setLoading(true); load() }} className="nm-btn-primary" style={{ padding: "10px 22px", fontSize: "16px" }}>{L("Try again", "फिर कोशिश करें")}</button>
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
          <span>{L(`Could not connect to ePoS. Showing saved data: last saved ${whenText}`, `ePoS से कनेक्ट नहीं हुआ। पुराना डेटा दिखा रहे हैं: आखिरी बार ${whenText}`)}</span>
          <button onClick={refresh} disabled={refreshing} style={{ marginLeft: "auto", textDecoration: "underline", background: "none", border: "none", cursor: "pointer", fontSize: "14px", color: "inherit", fontWeight: 600, whiteSpace: "nowrap" }}>
            {t.refresh}
          </button>
        </div>
      ) : when && (
        <p style={{ textAlign: "center", fontSize: "13px", color: "var(--nm-text-faint)", padding: "8px 0 0" }}>
          🟢 {L("Updated", "अपडेट")} {whenText}
        </p>
      )}

      <div style={{ maxWidth: "900px", margin: "0 auto", padding: "12px 14px 16px", display: "flex", flexDirection: "column", gap: "14px" }}>
        <StatCards stats={stats} onBaakiClick={() => { setActiveTab("pending"); listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) }} />

        <StockCard href={dashboardUrl(fps_id, "stock", month, year)} stock={stock} />

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <DayWiseChart data={daywise} month={month} year={year} />
          {scheme && (
            <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", padding: "0 2px" }}>
              PHH <b>{scheme.PHH.cards}</b> · AAY <b>{scheme.AAY.cards}</b> {L("cards came this month", "कार्ड इस महीने आए")}
            </p>
          )}
          <TrendChart trends={trends} />
        </div>

        <div ref={listRef} className="nm-raised-sm nm-listbox">
          <div className="nm-tab-bar" style={{ marginBottom: "10px" }}>
            {(["distributed", "pending"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)} className={tab === activeTab ? "nm-tab-active" : "nm-tab-inactive"} aria-pressed={tab === activeTab}
                style={{ flex: 1, padding: "10px 6px", fontSize: "16px", cursor: "pointer" }}>
                {tab === "distributed" ? `${t.tabMila} (${stats?.mila_cards ?? 0})` : `${t.tabBaaki}${stats?.list_available && stats.baaki !== null ? ` (${stats.baaki})` : ""}`}
              </button>
            ))}
          </div>
          {activeTab === "distributed"
            ? <DistributedList fps_id={fps_id} month={month} year={year} shop={shopName} reloadKey={reloadKey} />
            : <BaakiList fps_id={fps_id} month={month} year={year} shop={shopName} reloadKey={reloadKey} onChanged={updateStats} />}
        </div>
      </div>
    </div>
  )
}

const fmtKg = (n: number) => `${Math.round(n).toLocaleString("en-IN")} kg`

/** Wheat and rice left, side by side. Opens the stock register. */
function StockCard({ href, stock }: { href: string; stock: StockRegister | null }) {
  const { t } = useLang()
  const L = useL()
  const left = (icon: string, name: string, kg: number, color: string) => (
    <span style={{ display: "block", flex: 1, minWidth: 0 }}>
      <span style={{ display: "block", fontSize: "14px", fontWeight: 600, color: "var(--nm-text-muted)" }}>{icon} {name}</span>
      <span style={{ display: "block", fontSize: "22px", fontWeight: 800, lineHeight: 1.3, whiteSpace: "nowrap", color: kg < 0 ? "var(--nm-red)" : color }}>{fmtKg(kg)}</span>
    </span>
  )
  return (
    <Link href={href} className="nm-raised-sm" style={{ display: "block", padding: "14px 16px", textDecoration: "none" }}>
      <span style={{ display: "flex", alignItems: "center", fontSize: "16px", fontWeight: 700, color: "var(--nm-text)" }}>
        📦 {t.stockRegister}
        <span style={{ marginLeft: "auto", fontSize: "15px", color: "var(--nm-accent)" }}>{L("See", "देखें")}</span>
      </span>
      {stock ? (
        <span style={{ display: "flex", gap: "14px", marginTop: "10px" }}>
          {left("🌾", L("Wheat left", "गेहूं बचा"), stock.wheat_left, "var(--nm-wheat)")}
          <span style={{ width: "1px", background: "var(--nm-line)" }} />
          {left("🍚", L("Rice left", "चावल बचा"), stock.rice_left, "var(--nm-rice)")}
        </span>
      ) : (
        <span style={{ display: "block", fontSize: "14px", color: "var(--nm-text-muted)", marginTop: "4px" }}>
          {L("Tap to see the wheat and rice left (from ePoS)", "बचा गेहूं और चावल देखने के लिए दबाएं (ePoS से)")}
        </span>
      )}
    </Link>
  )
}

function LoadingScreen() {
  const { t } = useLang()
  return (
    <div className="nm-surface min-h-screen" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: "var(--nm-bg)", boxShadow: "8px 8px 16px var(--nm-shadow-dark), -8px -8px 16px var(--nm-shadow-light)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontSize: "28px" }}>🌾</div>
        <p style={{ color: "var(--nm-text-muted)", fontWeight: 600 }}>{t.loadingData}</p>
        <p style={{ color: "var(--nm-text-faint)", fontSize: "14px", marginTop: "4px" }}>{t.firstTimeSlow}</p>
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
        <h2 style={{ fontSize: "17px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "8px" }}>{t.errorTitle}</h2>
        <p style={{ fontSize: "15px", color: "var(--nm-text-muted)", marginBottom: "20px" }}>{error}</p>
        <button onClick={onBack} className="nm-btn-primary" style={{ padding: "11px 24px", fontSize: "16px" }}>
          {t.wapasJao}
        </button>
      </div>
    </div>
  )
}
