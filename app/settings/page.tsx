"use client"
// One Settings screen (the old Profile screen is part of it). Open it with ⚙
// from any screen; with ?fps= it also shows that shop.
import { Suspense, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useLang } from "@/lib/LanguageContext"
import { useDark } from "@/lib/DarkModeContext"
import { LANG_LABELS, Lang, mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { useFpsId, dashboardUrl } from "@/lib/useFpsId"
import { getBaakiBase, setBaakiBase, getPageSize, saveLastRoute, setPageSize } from "@/lib/prefs"
import TopBar from "@/components/TopBar"
import { NotGovernment } from "@/components/FirstRunNotice"
import { isDemoFps } from "@/lib/logic"
import type { BaakiBase, Dealer } from "@/lib/types"
import { cacheStats, checkPortal, clearAll, clearShop, fetchDealer, isNative, refreshMonth } from "@/lib/api"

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
  const [base, setBase] = useState<BaakiBase>("3")
  const [size, setSize] = useState(50)
  const [portalOnline, setPortalOnline] = useState<boolean | null>(null)
  const [native, setNative] = useState(true)
  const [dbStats, setDbStats] = useState<{ shops: number; transactions: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    setBase(getBaakiBase())
    setSize(getPageSize())
    setNative(isNative())
    cacheStats().then(setDbStats).catch(() => setDbStats(null))
  }, [])
  useEffect(() => { if (!isDemoFps(fps)) checkPortal().then(setPortalOnline) }, [fps])
  useEffect(() => {
    if (fps) fetchDealer(fps).then(setDealer).catch(() => setDealer(null))
  }, [fps])

  const now = new Date()
  const cm = now.getMonth() + 1, cy = now.getFullYear()

  async function sync() {
    setBusy(true); setMsg("")
    try {
      const n = await refreshMonth(fps, cm, cy)
      setMsg(`✅ ${mName(cm, lang)} ${cy}: ${n} ${L("cards updated", "कार्ड अपडेट", "card update hue")}`)
    } catch {
      setMsg(`🔴 ${L("Could not connect to ePoS", "ePoS से कनेक्ट नहीं हुआ", "ePoS se connect nahi hua")}`)
    } finally { setBusy(false) }
  }

  async function removeShop() {
    if (!confirm(L(`Delete all data saved for shop ${fps}?`, `दुकान ${fps} का सारा सेव डेटा हटाएं?`, `Shop ${fps} ka sara saved data delete karein?`))) return
    setBusy(true)
    try {
      await clearShop(fps)
      router.push("/")
    } finally { setBusy(false) }
  }

  async function removeAll() {
    if (!confirm(L("Delete all data saved on this phone?", "इस फ़ोन से सारा सेव डेटा हटाएं?", "Is phone se sara saved data delete karein?"))) return
    setBusy(true); setMsg("")
    try {
      await clearAll()
      localStorage.removeItem("dealerhisab_recent_fps")
      saveLastRoute("/", "")   // the last screen holds the FPS ID
      setMsg(L("✅ All data cleared", "✅ सब हटाया गया", "✅ Sab clear ho gaya"))
      setDbStats({ shops: 0, transactions: 0 })
    } catch {
      setMsg("❌ Error")
    } finally { setBusy(false) }
  }

  const section: React.CSSProperties = { padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }
  const label: React.CSSProperties = { fontSize: "10px", fontWeight: 700, color: "var(--nm-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "2px" }

  return (
    <div className="nm-surface min-h-screen">
      <TopBar title={`⚙ ${t.settingsTitle}`} subtitle="DealerHisab" fallback={fps ? dashboardUrl(fps) : "/"} hideSettings />

      <div style={{ maxWidth: "480px", margin: "0 auto", padding: "16px 14px", display: "flex", flexDirection: "column", gap: "14px" }}>

        {/* This shop */}
        {fps && (
          <div className="nm-raised" style={section}>
            <p style={label}>🏪 {L("This shop", "यह दुकान", "Ye dukaan")}</p>
            <p style={{ fontSize: "16px", fontWeight: 800, color: "var(--nm-text)" }}>{dealer?.del_name || "—"}</p>
            {[
              [L("FPS ID", "FPS आईडी", "FPS ID"), fps],
              [L("District", "ज़िला", "Zila"), dealer?.dist_name],
              [L("Block", "प्रखंड", "Block"), dealer?.afso_name],
              [L("Registered cards (ePoS)", "रजिस्टर्ड कार्ड (ePoS)", "Registered card (ePoS)"), dealer?.total_cards],
            ].map(([k, v]) => <Line key={String(k)} k={String(k)} v={v ?? "—"} />)}
            <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
              <button onClick={sync} disabled={busy} className="nm-btn-primary" style={{ flex: 1, padding: "10px", fontSize: "13px", opacity: busy ? 0.6 : 1 }}>
                🔄 {L(`Refresh ${mName(cm, lang)} from ePoS`, `${mName(cm, lang)} ePoS से ताज़ा करें`, `${mName(cm, lang)} ePoS se refresh`)}
              </button>
              <button onClick={removeShop} disabled={busy} className="nm-btn-secondary" style={{ padding: "10px", fontSize: "13px", color: "var(--nm-red)" }}>🗑</button>
            </div>
          </div>
        )}

        {/* Baaki base */}
        <div className="nm-raised" style={section}>
          <p style={label}>⏳ {L("Count Baaki against", "बाकी किससे गिनें", "Baaki kisse ginein")}</p>
          {([
            ["3", L("Unique cards of the last 3 months", "पिछले 3 महीने के अलग-अलग कार्ड", "Pichhle 3 mahine ke unique card")],
            ["6", L("Unique cards of the last 6 months", "पिछले 6 महीने के अलग-अलग कार्ड", "Pichhle 6 mahine ke unique card")],
            ["registered", L("Only my registered card list (upload CSV on the Baaki screen)", "सिर्फ मेरी रजिस्टर्ड कार्ड सूची (बाकी स्क्रीन पर CSV अपलोड करें)", "Sirf meri registered card list (Baaki screen par CSV upload karein)")],
          ] as [BaakiBase, string][]).map(([v, text]) => (
            <Choice key={v} on={base === v} onClick={() => { setBaakiBase(v); setBase(v) }}>{text}</Choice>
          ))}
          <p style={{ fontSize: "10px", color: "var(--nm-text-faint)" }}>
            {L("Baaki = these cards − cards that came this month.", "बाकी = ये कार्ड − इस महीने आए कार्ड।", "Baaki = ye card − is mahine aaye card.")}
          </p>
        </div>

        {/* List size */}
        <div className="nm-raised" style={section}>
          <p style={label}>📄 {L("Rows per page in lists", "सूची में एक पेज पर", "List mein ek page par")}</p>
          <div style={{ display: "flex", gap: "8px" }}>
            {[50, 100, 0].map(n => (
              <Choice key={n} on={size === n} onClick={() => { setPageSize(n); setSize(n) }} center>{n === 0 ? L("All", "सभी", "Sab") : n}</Choice>
            ))}
          </div>
        </div>

        {/* Language */}
        <div className="nm-raised" style={section}>
          <p style={label}>🌐 {L("Language", "भाषा", "Bhasha")}</p>
          <div style={{ display: "flex", gap: "8px" }}>
            {(["en", "hi", "hl"] as Lang[]).map(l => (
              <Choice key={l} on={l === lang} onClick={() => setLang(l)} center>{LANG_LABELS[l]}</Choice>
            ))}
          </div>
        </div>

        {/* Dark mode */}
        <div className="nm-raised" style={{ padding: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "18px" }}>{isDark ? "🌙" : "☀️"}</span>
          <p style={{ flex: 1, fontSize: "13px", fontWeight: 700, color: "var(--nm-text)" }}>{L("Dark mode", "डार्क मोड", "Dark mode")}</p>
          <button onClick={toggleDark} aria-label="Dark mode" style={{
            width: "48px", height: "28px", borderRadius: "14px", border: "none", cursor: "pointer", background: "var(--nm-bg)",
            boxShadow: "inset 4px 4px 8px var(--nm-shadow-dark), inset -4px -4px 8px var(--nm-shadow-light)", position: "relative", padding: 0,
          }}>
            <div style={{ position: "absolute", top: "4px", left: isDark ? "calc(100% - 24px)" : "4px", width: "20px", height: "20px", borderRadius: "50%", background: isDark ? "var(--nm-green)" : "var(--nm-text-faint)", transition: "left 0.2s" }} />
          </button>
        </div>

        {/* Data */}
        <div className="nm-raised" style={section}>
          <p style={label}>🗄 {L("Data on this phone", "इस फ़ोन का डेटा", "Is phone ka data")}</p>
          <Line k={L("Saved shops", "सेव दुकानें", "Saved dukaan")} v={dbStats?.shops ?? "—"} />
          <Line k={L("Saved transactions", "सेव लेन-देन", "Saved transaction")} v={dbStats?.transactions?.toLocaleString() ?? "—"} />
          <p style={{ fontSize: "10px", color: "var(--nm-text-faint)" }}>
            {L("Each screen gets fresh data from ePoS when you open it; tap 🔄 to update again. If ePoS is down, the last saved data is shown with its time.",
               "हर स्क्रीन खोलने पर ePoS से ताज़ा डेटा आता है; फिर से अपडेट के लिए 🔄 दबाएं। ePoS बंद हो तो आखिरी सेव डेटा समय के साथ दिखता है।",
               "Har screen kholne par ePoS se taaza data aata hai; dobara update ke liye 🔄 dabayein. ePoS band ho to last saved data time ke saath dikhta hai.")}
          </p>
          <button onClick={removeAll} disabled={busy} className="nm-btn-secondary" style={{ padding: "10px", fontSize: "13px", color: "var(--nm-red)", opacity: busy ? 0.5 : 1 }}>
            🗑 {L("Clear all data on this phone", "फ़ोन से सारा डेटा हटाएं", "Phone se sara data clear karein")}
          </button>
        </div>
        {msg && <p style={{ fontSize: "12px", textAlign: "center" }}>{msg}</p>}

        <div className="nm-flat" style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "12px", color: "var(--nm-text-muted)" }}>🌐 ePoS</span>
          {isDemoFps(fps)
            ? <span className="nm-badge-orange">● Demo</span>
            : !native
            ? <span className="nm-badge-orange">● Demo (browser)</span>
            : portalOnline === null
            ? <span style={{ fontSize: "11px", color: "var(--nm-text-faint)" }}>…</span>
            : <span className={portalOnline ? "nm-badge-green" : "nm-badge-orange"}>{portalOnline ? "● Online" : "● Offline"}</span>}
        </div>

        <div className="nm-raised" style={section}>
          <p style={label}>ℹ {L("About", "बारे में", "Baare mein")}</p>
          <Line k={L("Version", "संस्करण", "Version")} v="0.2.0" />
          <Line k={L("Data stored", "डेटा कहाँ है", "Data kahan hai")} v={L("Only on this phone", "सिर्फ इस फ़ोन पर", "Sirf is phone par")} />
          <NotGovernment />
        </div>

        <div className="nm-flat" style={{ padding: "12px 14px", fontSize: "11px", color: "var(--nm-text-faint)", lineHeight: 1.6 }}>⚠ {t.footerDisclaimer}</div>
      </div>
    </div>
  )
}

function Line({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="nm-flat" style={{ display: "flex", justifyContent: "space-between", gap: "10px", padding: "9px 12px" }}>
      <span style={{ fontSize: "12px", color: "var(--nm-text-muted)" }}>{k}</span>
      <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--nm-text)", textAlign: "right" }}>{v}</span>
    </div>
  )
}

function Choice({ on, onClick, children, center }: { on: boolean; onClick: () => void; children: React.ReactNode; center?: boolean }) {
  return (
    <button onClick={onClick} className={on ? "nm-pressed" : "nm-flat"} aria-pressed={on}
      style={{ flex: center ? 1 : undefined, padding: "10px 12px", fontSize: "13px", fontWeight: on ? 800 : 500, color: on ? "var(--nm-green)" : "var(--nm-text-muted)", border: "none", cursor: "pointer", background: "transparent", borderRadius: "10px", textAlign: center ? "center" : "left" }}>
      {!center && (on ? "◉ " : "○ ")}{children}
    </button>
  )
}
