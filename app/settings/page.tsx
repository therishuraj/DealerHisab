"use client"
// One Settings screen (the old Profile screen is part of it). Open it with ⚙
// from any screen; with ?fps= it also shows that shop.
import { Suspense, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useLang } from "@/lib/LanguageContext"
import { useDark } from "@/lib/DarkModeContext"
import { LANG_LABELS, Lang, mName, mShort } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { useFpsId, dashboardUrl } from "@/lib/useFpsId"
import { baseMonths, forgetShop, getBaakiBase, setBaakiBase } from "@/lib/prefs"
import TopBar from "@/components/TopBar"
import { NotGovernment } from "@/components/FirstRunNotice"
import { isDemoFps } from "@/lib/logic"
import type { BaakiBase, Dealer } from "@/lib/types"
import { cacheStats, checkPortal, clearAll, clearShop, fetchDealer, fetchMasterStatus, fetchUniqueCards, isNative, refreshMonth } from "@/lib/api"
import { log } from "@/lib/log"

export default function SettingsPage() {
  return <Suspense fallback={null}><Settings /></Suspense>
}

function Settings() {
  const router = useRouter()
  const fps = useFpsId()
  const { lang, t, setLang } = useLang()
  const L = useL()
  const { isDark, toggleDark } = useDark()

  const [dealer, setDealer] = useState<Dealer | null>(null)
  const [base, setBase] = useState<BaakiBase | null>(null)
  const [counted, setCounted] = useState<{ label: string; cards: string } | null>(null)   // how many cards the chosen base has
  const [portalOnline, setPortalOnline] = useState<boolean | null>(null)
  const [native, setNative] = useState(true)
  const [dbStats, setDbStats] = useState<{ shops: number; transactions: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    setBase(getBaakiBase())

    setNative(isNative())
    cacheStats().then(setDbStats).catch(() => setDbStats(null))
  }, [])
  useEffect(() => { if (!isDemoFps(fps)) checkPortal().then(setPortalOnline) }, [fps])
  useEffect(() => {
    if (fps) fetchDealer(fps).then(setDealer).catch(() => setDealer(null))
  }, [fps])

  const now = new Date()
  const cm = now.getMonth() + 1, cy = now.getFullYear()

  // The number for the choice below: unique cards of the last 3 or 6 months, or the uploaded list.
  useEffect(() => {
    if (!fps || !base) return
    let stop = false
    const show = (label: string, cards: string) => { if (!stop) setCounted({ label, cards }) }
    if (base === "registered") {
      const label = L("Cards in my RC list", "मेरी RC सूची के कार्ड")
      show(label, "…")
      fetchMasterStatus(fps)
        .then(s => show(label, s.has_master ? String(s.total) : L("no list yet", "अभी सूची नहीं")))
        .catch(e => { log.warn("settings", "RC list not read", e); show(label, "—") })
    } else {
      const n = baseMonths(base)
      const label = L(`Different cards in the last ${n} months`, `पिछले ${n} महीने के अलग-अलग कार्ड`)
      show(label, "…")
      fetchUniqueCards(fps, cm, cy, n)
        .then(({ cards, months }) => {
          const first = months[0], last = months[months.length - 1]
          if (!first) return show(label, "—")
          show(`${label} (${mShort(first.month, lang)}${months.length > 1 ? `–${mShort(last.month, lang)}` : ""})`, String(cards))
        })
        .catch(e => { log.warn("settings", "Unique cards not counted", e); show(label, "—") })
    }
    return () => { stop = true }
  }, [fps, base, cm, cy, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  async function sync() {
    setBusy(true); setMsg("")
    try {
      const n = await refreshMonth(fps, cm, cy)
      setMsg(`✅ ${mName(cm, lang)} ${cy}: ${n} ${L("cards updated", "कार्ड अपडेट")}`)
    } catch {
      setMsg(`🔴 ${L("Could not connect to ePoS", "ePoS से कनेक्ट नहीं हुआ")}`)
    } finally { setBusy(false) }
  }

  async function removeShop() {
    if (!confirm(L(`Delete all data saved for shop ${fps}?`, `दुकान ${fps} का सारा सेव डेटा हटाएं?`))) return
    setBusy(true)
    try {
      await clearShop(fps)
      forgetShop()
      router.push("/")
    } finally { setBusy(false) }
  }

  async function removeAll() {
    if (!confirm(L("Delete all data saved on this phone?", "इस फ़ोन से सारा सेव डेटा हटाएं?"))) return
    setBusy(true); setMsg("")
    try {
      await clearAll()
      localStorage.removeItem("dealerhisab_recent_fps")
      forgetShop()
      setMsg(L("✅ All data cleared", "✅ सब हटाया गया"))
      setDbStats({ shops: 0, transactions: 0 })
    } catch {
      setMsg("❌ Error")
    } finally { setBusy(false) }
  }

  const section: React.CSSProperties = { padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }
  const label: React.CSSProperties = { fontSize: "12px", fontWeight: 700, color: "var(--nm-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "2px" }

  return (
    <div className="nm-surface min-h-screen">
      <TopBar title={`⚙ ${t.settingsTitle}`} subtitle="DealerHisab" fallback={fps ? dashboardUrl(fps) : "/"} hideSettings />

      <div style={{ maxWidth: "480px", margin: "0 auto", padding: "16px 14px", display: "flex", flexDirection: "column", gap: "14px" }}>

        {/* This shop */}
        {fps && (
          <div className="nm-raised" style={section}>
            <p style={label}>🏪 {L("This shop", "यह दुकान")}</p>
            <p style={{ fontSize: "17px", fontWeight: 800, color: "var(--nm-text)" }}>{dealer?.del_name || "—"}</p>
            {[
              [L("FPS ID", "FPS आईडी"), fps],
              [L("District", "ज़िला"), dealer?.dist_name],
              [L("Block", "प्रखंड"), dealer?.afso_name],
              [L("Registered cards (ePoS)", "रजिस्टर्ड कार्ड (ePoS)"), dealer?.total_cards],
              ...(counted ? [[counted.label, counted.cards]] : []),
            ].map(([k, v]) => <Line key={String(k)} k={String(k)} v={v ?? "—"} />)}
            <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
              <button onClick={sync} disabled={busy} className="nm-btn-primary" style={{ flex: 1, padding: "10px", fontSize: "15px", opacity: busy ? 0.6 : 1 }}>
                🔄 {L(`Refresh ${mName(cm, lang)} from ePoS`, `${mName(cm, lang)} ePoS से ताज़ा करें`)}
              </button>
              <button onClick={removeShop} disabled={busy} className="nm-btn-danger" aria-label={L("Delete this shop's data", "इस दुकान का डेटा हटाएं")} style={{ padding: "10px 14px", fontSize: "15px" }}>🗑</button>
            </div>
            <button onClick={() => router.push("/")} className="nm-btn-secondary" style={{ padding: "11px", fontSize: "15px" }}>
              🏪 {L("Open another shop", "दूसरी दुकान खोलें")}
            </button>
          </div>
        )}

        {/* Baaki base */}
        <div className="nm-raised" style={section}>
          <p style={label}>⏳ {L("Count Baaki against", "बाकी किससे गिनें")}</p>
          {([
            ["3", L("Unique cards of the last 3 months", "पिछले 3 महीने के अलग-अलग कार्ड")],
            ["6", L("Unique cards of the last 6 months", "पिछले 6 महीने के अलग-अलग कार्ड")],
            ["registered", L("Only my uploaded RC list (upload it in the Baaki tab)", "सिर्फ मेरी अपलोड की गई RC सूची (बाकी टैब में अपलोड करें)")],
          ] as [BaakiBase, string][]).map(([v, text]) => (
            <Choice key={v} on={base === v} onClick={() => { setBaakiBase(v); setBase(v) }}>{text}</Choice>
          ))}
          <p style={{ fontSize: "12px", color: "var(--nm-text-faint)" }}>
            {L("Baaki = these cards − cards that came this month. An RC list you upload is added to the 3 or 6 months.",
               "बाकी = ये कार्ड − इस महीने आए कार्ड। आपकी अपलोड की गई RC सूची 3 या 6 महीने में जुड़ती है।")}
          </p>
        </div>


        {/* Language */}
        <div className="nm-raised" style={section}>
          <p style={label}>🌐 {L("Language", "भाषा")}</p>
          <div style={{ display: "flex", gap: "8px" }}>
            {(["en", "hi"] as Lang[]).map(l => (
              <Choice key={l} on={l === lang} onClick={() => setLang(l)} center>{LANG_LABELS[l]}</Choice>
            ))}
          </div>
        </div>

        {/* Dark mode */}
        <div className="nm-raised" style={{ padding: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "20px" }}>{isDark ? "🌙" : "☀️"}</span>
          <p style={{ flex: 1, fontSize: "15px", fontWeight: 700, color: "var(--nm-text)" }}>{L("Dark mode", "डार्क मोड")}</p>
          <button onClick={toggleDark} aria-label="Dark mode" style={{
            width: "50px", height: "30px", borderRadius: "15px", border: "2px solid var(--nm-field)", cursor: "pointer", background: "var(--nm-tab-bg)", position: "relative", padding: 0,
          }}>
            <div style={{ position: "absolute", top: "3px", left: isDark ? "calc(100% - 23px)" : "3px", width: "20px", height: "20px", borderRadius: "50%", background: isDark ? "var(--nm-accent)" : "var(--nm-text-faint)", transition: "left 0.2s" }} />
          </button>
        </div>

        {/* Data */}
        <div className="nm-raised" style={section}>
          <p style={label}>🗄 {L("Data on this phone", "इस फ़ोन का डेटा")}</p>
          <Line k={L("Saved shops", "सेव दुकानें")} v={dbStats?.shops ?? "—"} />
          <Line k={L("Saved transactions", "सेव लेन-देन")} v={dbStats?.transactions?.toLocaleString() ?? "—"} />
          <p style={{ fontSize: "12px", color: "var(--nm-text-faint)" }}>
            {L("Each screen gets fresh data from ePoS when you open it; tap 🔄 to update again. If ePoS is down, the last saved data is shown with its time.",
               "हर स्क्रीन खोलने पर ePoS से ताज़ा डेटा आता है; फिर से अपडेट के लिए 🔄 दबाएं। ePoS बंद हो तो आखिरी सेव डेटा समय के साथ दिखता है।")}
          </p>
          <button onClick={removeAll} disabled={busy} className="nm-btn-danger" style={{ padding: "11px", fontSize: "15px" }}>
            🗑 {L("Clear all data on this phone", "फ़ोन से सारा डेटा हटाएं")}
          </button>
        </div>
        {msg && <p style={{ fontSize: "14px", textAlign: "center" }}>{msg}</p>}

        <div className="nm-flat" style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "14px", color: "var(--nm-text-muted)" }}>🌐 ePoS</span>
          {isDemoFps(fps)
            ? <span className="nm-badge-orange">● Demo</span>
            : !native
            ? <span className="nm-badge-orange">● Demo (browser)</span>
            : portalOnline === null
            ? <span style={{ fontSize: "13px", color: "var(--nm-text-faint)" }}>…</span>
            : <span className={portalOnline ? "nm-badge-green" : "nm-badge-orange"}>{portalOnline ? "● Online" : "● Offline"}</span>}
        </div>

        <div className="nm-raised" style={section}>
          <p style={label}>ℹ {L("About", "बारे में")}</p>
          <Line k={L("Version", "संस्करण")} v="0.2.0" />
          <Line k={L("Data stored", "डेटा कहाँ है")} v={L("Only on this phone", "सिर्फ इस फ़ोन पर")} />
          <NotGovernment />
        </div>

        <div className="nm-flat" style={{ padding: "12px 14px", fontSize: "13px", color: "var(--nm-text-faint)", lineHeight: 1.6 }}>⚠ {t.footerDisclaimer}</div>
      </div>
    </div>
  )
}

function Line({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="nm-flat" style={{ display: "flex", justifyContent: "space-between", gap: "10px", padding: "9px 12px" }}>
      <span style={{ fontSize: "14px", color: "var(--nm-text-muted)" }}>{k}</span>
      <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text)", textAlign: "right" }}>{v}</span>
    </div>
  )
}

function Choice({ on, onClick, children, center }: { on: boolean; onClick: () => void; children: React.ReactNode; center?: boolean }) {
  return (
    <button onClick={onClick} className={on ? "nm-pressed" : "nm-flat"} aria-pressed={on}
      style={{ flex: center ? 1 : undefined, padding: "10px 12px", fontSize: "15px", fontWeight: on ? 800 : 500, color: on ? "var(--nm-accent)" : "var(--nm-text-muted)", border: "none", cursor: "pointer", background: "transparent", borderRadius: "10px", textAlign: center ? "center" : "left" }}>
      {!center && (on ? "◉ " : "○ ")}{children}
    </button>
  )
}
