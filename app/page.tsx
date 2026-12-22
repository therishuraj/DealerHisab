"use client"
import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useLang } from "@/lib/LanguageContext"
import { LANG_LABELS, Lang } from "@/lib/i18n"
import { getDistrictHint } from "@/lib/districts"
import { discoverDealer } from "@/lib/api"
import { log } from "@/lib/log"
import { dashboardUrl } from "@/lib/useFpsId"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import { cleanFpsId, DEMO_FPS, isDemoFps, prevMonth } from "@/lib/logic"

type DiscoveryState = "idle" | "discovering" | "found" | "not_found" | "error"

const STORAGE_KEY = "dealerhisab_recent_fps"

function getRecentFps(): { fps_id: string; name?: string; dist?: string }[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")
  } catch (e) {
    log.warn("home", "Recent shops list was unreadable", e)
    return []
  }
}

function saveRecentFps(fps_id: string, name?: string, dist?: string) {
  const recent = getRecentFps().filter(r => r.fps_id !== fps_id)
  recent.unshift({ fps_id, name, dist })
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recent.slice(0, 5)))
}

/** While typing: digits, or the letters of DEMO. */
function typedFpsId(v: string): string {
  const s = v.trim().toUpperCase()
  return s && DEMO_FPS.startsWith(s) ? s : v.replace(/\D/g, "")
}

export default function Home() {
  const { lang, t, setLang } = useLang()
  const L = useL()
  const [fpsId, setFpsId] = useState("")
  const [state, setState] = useState<DiscoveryState>("idle")
  const [error, setError] = useState("")
  const [stepIdx, setStepIdx] = useState(0)
  const now0 = new Date()
  const [pick, setPick] = useState(`${now0.getFullYear()}-${now0.getMonth() + 1}`)
  const [pickY, pickM] = pick.split("-").map(Number)
  const monthChoices = (() => {
    const out: [number, number][] = []
    let [m, y] = [now0.getMonth() + 1, now0.getFullYear()]
    for (let i = 0; i < 12; i++) { out.push([m, y]); [m, y] = prevMonth(m, y) }
    return out
  })()
  const [recentFps, setRecentFps] = useState<{ fps_id: string; name?: string; dist?: string }[]>([])
  const router = useRouter()
  const pollRef = useRef<NodeJS.Timeout | null>(null)
  const animRef = useRef<NodeJS.Timeout | null>(null)

  const districtHint = getDistrictHint(fpsId)

  useEffect(() => {
    const recent = getRecentFps()
    setRecentFps(recent)
    if (recent.length > 0 && !fpsId) {
      setFpsId(recent[0].fps_id)
    }
  }, [])

  function stopPolling() {
    if (pollRef.current) clearInterval(pollRef.current)
    if (animRef.current) clearInterval(animRef.current)
  }

  useEffect(() => () => stopPolling(), [])

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    await search(fpsId)
  }

  async function search(typed: string) {
    const id = cleanFpsId(typed)
    if (!isDemoFps(id) && id.length < 8) {
      setError(t.validFpsError)
      return
    }
    setError("")
    setState("discovering")
    setStepIdx(0)

    const steps = [t.stepBlocks, t.stepDealers, t.stepCache, t.stepReady]

    let si = 0
    animRef.current = setInterval(() => {
      si = (si + 1) % steps.length
      setStepIdx(si)
    }, 2500)

    try {
      const dealer = await discoverDealer(id)
      stopPolling()
      if (dealer) {
        setState("found")
        saveRecentFps(id, dealer.del_name, dealer.dist_name)
        router.push(dashboardUrl(id, "", pickM, pickY))
      } else {
        setState("not_found")
        setError(t.notFoundError)
      }
    } catch (e) {
      log.error("home", `Lookup failed for ${id}`, e)
      stopPolling()
      setState("error")
      setError(t.serverError)
    }
  }

  function handleReset() {
    stopPolling()
    setState("idle")
    setError("")
  }

  const isDiscovering = state === "discovering"
  const steps = [t.stepBlocks, t.stepDealers, t.stepCache, t.stepReady]

  return (
    <main className="min-h-screen nm-surface flex flex-col">
      {/* Hero */}
      <div style={{ background: "linear-gradient(160deg, #2f5940, #4a7c59, #6b9e7c)", padding: "36px 20px 56px", textAlign: "center", position: "relative" }}>
        {/* Settings link */}
        <Link
          href="/settings"
          style={{ position: "absolute", top: "12px", left: "14px", width: "32px", height: "32px", borderRadius: "50%", background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", textDecoration: "none", color: "white" }}
          title={t.settingsTitle}
        >⚙</Link>
        {/* Language toggle */}
        <div style={{ position: "absolute", top: "12px", right: "14px", display: "flex", gap: "4px", background: "rgba(0,0,0,0.15)", borderRadius: "20px", padding: "3px" }}>
          {(["en", "hi", "hl"] as Lang[]).map(l => (
            <button
              key={l}
              onClick={() => setLang(l)}
              style={{
                fontSize: "11px",
                padding: "4px 10px",
                borderRadius: "14px",
                border: "none",
                cursor: "pointer",
                fontWeight: l === lang ? 800 : 500,
                background: l === lang ? "white" : "transparent",
                color: l === lang ? "#2f5940" : "rgba(255,255,255,0.75)",
                transition: "all 0.15s",
                outline: "none",
              }}
            >
              {LANG_LABELS[l]}
            </button>
          ))}
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "rgba(255,255,255,0.12)", color: "white", fontSize: "11px", fontWeight: 700, padding: "4px 14px", borderRadius: "16px", marginBottom: "14px", backdropFilter: "blur(4px)" }}>
          🌾 {t.biharPdsBadge}
        </div>
        <h1 style={{ fontSize: "36px", fontWeight: 900, color: "white", marginBottom: "4px", letterSpacing: "-0.02em" }}>
          {t.appName}
        </h1>
        <p style={{ fontSize: "15px", color: "rgba(255,255,255,0.8)", marginBottom: "2px" }}>
          {t.homeTagline}
        </p>
        <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.5)" }}>
          {t.homeSubtitle}
        </p>
      </div>

      {/* Main card — floats over hero */}
      <div style={{ maxWidth: "420px", width: "100%", margin: "-30px auto 0", padding: "0 16px", position: "relative", zIndex: 2 }}>
        <div className="nm-raised-lg" style={{ padding: "24px 22px" }}>
          {!isDiscovering ? (
            <>
              <p style={{ fontSize: "15px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "3px" }}>
                {t.enterFpsId}
              </p>
              <p style={{ fontSize: "12px", color: "var(--nm-text-muted)", marginBottom: "14px" }}>
                {t.fpsHint}
              </p>

              {/* Recent chips */}
              {recentFps.length > 0 && (
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "10px" }}>
                  {recentFps.slice(0, 3).map(r => (
                    <button
                      key={r.fps_id}
                      onClick={() => setFpsId(r.fps_id)}
                      className="nm-flat"
                      style={{ fontSize: "11px", fontWeight: 600, color: "var(--nm-green)", padding: "4px 10px", cursor: "pointer", border: "none", background: "inherit" }}
                    >
                      🕐 {r.fps_id}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleSearch} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <input
                    className="nm-input"
                    type="text"
                    value={fpsId}
                    onChange={e => setFpsId(typedFpsId(e.target.value))}
                    placeholder={t.fpsIdPlaceholder}
                    maxLength={16}
                    inputMode="numeric"
                    style={{ fontSize: "18px", fontFamily: "monospace", fontWeight: 700, letterSpacing: "0.05em", width: "100%", boxSizing: "border-box" }}
                  />
                  {districtHint && (
                    <p style={{ fontSize: "11px", color: "var(--nm-green)", fontWeight: 700, marginTop: "5px", paddingLeft: "2px" }}>
                      📍 {t.districtHint}: {districtHint}
                    </p>
                  )}
                </div>
                <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--nm-text-muted)" }}>
                    📅 {lang === "hi" ? "महीना" : lang === "hl" ? "Mahina" : "Month"}
                  </span>
                  <select className="nm-input" value={pick} onChange={e => setPick(e.target.value)} aria-label="Month"
                    style={{ fontSize: "15px", fontWeight: 600, width: "100%", boxSizing: "border-box" }}>
                    {monthChoices.map(([m, y]) => (
                      <option key={`${y}-${m}`} value={`${y}-${m}`}>{mName(m, lang)} {y}</option>
                    ))}
                  </select>
                </label>
                {error && (
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "10px", padding: "8px 12px", fontSize: "12px", color: "var(--nm-red)" }}>
                    {error}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={!isDemoFps(fpsId) && fpsId.length < 8}
                  className="nm-btn-primary"
                  style={{ padding: "13px", fontSize: "15px" }}
                >
                  {t.discoverBtn} →
                </button>
              </form>

              <p style={{ fontSize: "11px", color: "var(--nm-text-faint)", textAlign: "center", marginTop: "10px" }}>
                {t.firstTimeFull}
              </p>
              {/* The number keypad has no letters, so DEMO can also be opened with one tap. */}
              <button onClick={() => { setFpsId(DEMO_FPS); void search(DEMO_FPS) }}
                style={{ display: "block", margin: "10px auto 0", fontSize: "12px", fontWeight: 600, color: "var(--nm-green)", background: "none", border: "none", textDecoration: "underline", cursor: "pointer" }}>
                {L("Try with demo data (DEMO)", "डेमो डेटा से देखें (DEMO)", "Demo data se dekhein (DEMO)")}
              </button>
            </>
          ) : (
            /* Discovery progress */
            <div style={{ textAlign: "center", padding: "10px 0" }}>
              <div style={{ width: "90px", height: "90px", borderRadius: "50%", background: "var(--nm-bg)", boxShadow: "8px 8px 16px var(--nm-shadow-dark), -8px -8px 16px var(--nm-shadow-light)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                <div style={{ width: "68px", height: "68px", borderRadius: "50%", background: "var(--nm-bg)", boxShadow: "inset 4px 4px 8px var(--nm-shadow-dark), inset -4px -4px 8px var(--nm-shadow-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "26px" }}>🌾</div>
              </div>
              <p style={{ fontSize: "18px", fontWeight: 800, color: "var(--nm-text)", fontFamily: "monospace", marginBottom: "4px" }}>{fpsId}</p>
              <p style={{ fontSize: "13px", color: "var(--nm-text-muted)", marginBottom: "14px" }}>{t.discoverySub}</p>
              <div className="nm-pressed" style={{ padding: "10px 14px", marginBottom: "14px" }}>
                <p style={{ fontSize: "13px", fontWeight: 600, color: "var(--nm-green)" }}>{steps[stepIdx]}</p>
              </div>
              <div style={{ display: "flex", justifyContent: "center", gap: "6px", marginBottom: "14px" }}>
                {steps.map((_, i) => (
                  <div key={i} style={{ width: "8px", height: "8px", borderRadius: "50%", background: i <= stepIdx ? "var(--nm-green)" : "var(--nm-shadow-dark)", boxShadow: i <= stepIdx ? "2px 2px 4px var(--nm-shadow-dark), -2px -2px 4px var(--nm-shadow-light)" : "inset 2px 2px 4px var(--nm-shadow-dark)", transition: "all 0.3s" }} />
                ))}
              </div>
              <p style={{ fontSize: "11px", color: "var(--nm-text-faint)", marginBottom: "14px" }}>{t.firstTimeNote}</p>
              <button onClick={handleReset} style={{ fontSize: "12px", color: "var(--nm-text-faint)", background: "none", border: "none", textDecoration: "underline", cursor: "pointer" }}>
                {t.cancelBtn}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recent shops */}
      {recentFps.length > 0 && !isDiscovering && (
        <div style={{ maxWidth: "420px", width: "100%", margin: "20px auto 0", padding: "0 16px" }}>
          <p style={{ fontSize: "11px", fontWeight: 700, color: "var(--nm-text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "10px" }}>{t.recentShops}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {recentFps.map(r => (
              <button
                key={r.fps_id}
                onClick={() => { setFpsId(r.fps_id); router.push(dashboardUrl(r.fps_id, "", pickM, pickY)) }}
                className="nm-flat"
                style={{ display: "flex", alignItems: "center", gap: "10px", padding: "11px 14px", cursor: "pointer", border: "none", background: "inherit", textAlign: "left" }}
              >
                <div style={{ width: "32px", height: "32px", borderRadius: "9px", background: "var(--nm-bg)", boxShadow: "4px 4px 8px var(--nm-shadow-dark), -4px -4px 8px var(--nm-shadow-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", flexShrink: 0 }}>🏪</div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--nm-text)", fontFamily: "monospace" }}>{r.fps_id}</p>
                  {r.name && <p style={{ fontSize: "10px", color: "var(--nm-text-muted)" }}>{r.name}{r.dist ? ` · ${r.dist}` : ""}</p>}
                </div>
                <span style={{ fontSize: "12px", color: "var(--nm-green)", fontWeight: 700 }}>→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* How it works */}
      <section style={{ padding: "40px 20px", maxWidth: "560px", margin: "0 auto", width: "100%" }}>
        <p style={{ fontSize: "11px", fontWeight: 700, color: "var(--nm-text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", textAlign: "center", marginBottom: "20px" }}>{t.howItWorks}</p>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {[
            { n: "1", title: t.howStep1Title, desc: t.howStep1Desc },
            { n: "2", title: t.howStep2Title, desc: t.howStep2Desc },
            { n: "3", title: t.howStep3Title, desc: t.howStep3Desc },
          ].map(s => (
            <div key={s.n} className="nm-flat" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "9px", background: "var(--nm-bg)", boxShadow: "4px 4px 8px var(--nm-shadow-dark), -4px -4px 8px var(--nm-shadow-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: 800, color: "var(--nm-green)", flexShrink: 0 }}>{s.n}</div>
              <div>
                <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--nm-text)" }}>{s.title}</p>
                <p style={{ fontSize: "11px", color: "var(--nm-text-muted)" }}>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer style={{ background: "#2f5940", color: "rgba(255,255,255,0.6)", textAlign: "center", padding: "16px 20px", fontSize: "11px", marginTop: "auto" }}>
        <p style={{ color: "rgba(255,255,255,0.85)", fontWeight: 600, marginBottom: "2px" }}>DealerHisab</p>
        <p>{t.footerDisclaimer}</p>
      </footer>
    </main>
  )
}
