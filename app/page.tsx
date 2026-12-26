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
import Icon from "@/components/Icon"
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
      <div style={{ background: "var(--nm-top)", padding: "70px 20px 56px", textAlign: "center", position: "relative" }}>
        {/* Settings link */}
        <Link
          href="/settings"
          style={{ position: "absolute", top: "12px", left: "12px", width: "46px", height: "46px", borderRadius: "50%", background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "white" }}
          aria-label={t.settingsTitle}
        ><Icon name="gear" size={24} width={1.7} /></Link>
        {/* Language toggle */}
        <div style={{ position: "absolute", top: "12px", right: "12px", display: "flex", gap: "4px", background: "rgba(0,0,0,0.15)", borderRadius: "25px", padding: "3px" }}>
          {(["en", "hi"] as Lang[]).map(l => (
            <button
              key={l}
              onClick={() => setLang(l)}
              style={{
                fontSize: "16px",
                minHeight: "44px",
                padding: "0 14px",
                borderRadius: "22px",
                fontWeight: l === lang ? 800 : 500,
                background: l === lang ? "white" : "transparent",
                color: l === lang ? "#0a5163" : "rgba(255,255,255,0.9)",

              }}
            >
              {LANG_LABELS[l]}
            </button>
          ))}
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(255,255,255,0.12)", color: "white", fontSize: "14px", fontWeight: 700, padding: "4px 14px", borderRadius: "16px", marginBottom: "14px" }}>
          <Icon name="wheat" size={18} /> {t.biharPdsBadge}
        </div>
        <h1 style={{ fontSize: "30px", fontWeight: 900, color: "white", marginBottom: "4px", letterSpacing: "-0.02em" }}>
          {t.appName}
        </h1>
        <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.95)", marginBottom: "2px" }}>
          {t.homeTagline}
        </p>
        <p style={{ fontSize: "14px", color: "rgba(255,255,255,0.85)" }}>
          {t.homeSubtitle}
        </p>
      </div>

      {/* Main card — floats over hero */}
      <div style={{ maxWidth: "420px", width: "100%", margin: "-30px auto 0", padding: "0 16px", position: "relative", zIndex: 2 }}>
        <div className="nm-raised-lg" style={{ padding: "24px 22px" }}>
          {!isDiscovering ? (
            <>
              <p style={{ fontSize: "18px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "3px" }}>
                {t.enterFpsId}
              </p>
              <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", marginBottom: "14px" }}>
                {t.fpsHint}
              </p>

              {/* Recent chips */}
              {recentFps.length > 0 && (
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "10px" }}>
                  {recentFps.slice(0, 3).map(r => (
                    <button
                      key={r.fps_id}
                      onClick={() => setFpsId(r.fps_id)}
                      className="nm-btn-secondary"
                      style={{ fontSize: "16px", color: "var(--nm-accent)", padding: "0 12px" }}
                    >
                      <Icon name="clock" size={18} /> {r.fps_id}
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
                    <p style={{ fontSize: "14px", color: "var(--nm-accent)", fontWeight: 700, marginTop: "5px", paddingLeft: "2px" }}>
                      <Icon name="pin" size={17} /> {t.districtHint}: {districtHint}
                    </p>
                  )}
                </div>
                <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text-muted)" }}>
                    <Icon name="calendar" size={17} /> {L("Month", "महीना")}
                  </span>
                  <select className="nm-input" value={pick} onChange={e => setPick(e.target.value)} aria-label="Month"
                    style={{ fontSize: "16px", fontWeight: 600, width: "100%", boxSizing: "border-box" }}>
                    {monthChoices.map(([m, y]) => (
                      <option key={`${y}-${m}`} value={`${y}-${m}`}>{mName(m, lang)} {y}</option>
                    ))}
                  </select>
                </label>
                {error && (
                  <div style={{ background: "var(--nm-error-bg)", border: "1px solid var(--nm-red)", borderRadius: "10px", padding: "8px 12px", fontSize: "14px", color: "var(--nm-red)" }}>
                    {error}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={!isDemoFps(fpsId) && fpsId.length < 8}
                  className="nm-btn-primary"
                  style={{ padding: "13px", fontSize: "18px" }}
                >
                  {t.discoverBtn}
                </button>
              </form>

              <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", textAlign: "center", marginTop: "10px" }}>
                {t.firstTimeFull}
              </p>
              {/* The number keypad has no letters, so DEMO can also be opened with one tap. */}
              <button onClick={() => { setFpsId(DEMO_FPS); void search(DEMO_FPS) }} className="nm-link" style={{ display: "block", margin: "2px auto -10px" }}>
                {L("Try with demo data (DEMO)", "डेमो डेटा से देखें (DEMO)")}
              </button>
            </>
          ) : (
            /* Discovery progress */
            <div style={{ textAlign: "center", padding: "10px 0" }}>
              <div className="nm-flat" style={{ width: "80px", height: "80px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}><Icon name="wheat" size={38} color="var(--nm-wheat)" /></div>
              <p style={{ fontSize: "18px", fontWeight: 800, color: "var(--nm-text)", fontFamily: "monospace", marginBottom: "4px" }}>{fpsId}</p>
              <p style={{ fontSize: "16px", color: "var(--nm-text-muted)", marginBottom: "14px" }}>{t.discoverySub}</p>
              <div className="nm-pressed" style={{ padding: "10px 14px", marginBottom: "14px" }}>
                <p style={{ fontSize: "16px", fontWeight: 600, color: "var(--nm-accent)" }}>{steps[stepIdx]}</p>
              </div>
              <div style={{ display: "flex", justifyContent: "center", gap: "6px", marginBottom: "14px" }}>
                {steps.map((_, i) => (
                  <div key={i} style={{ width: "8px", height: "8px", borderRadius: "50%", background: i <= stepIdx ? "var(--nm-accent)" : "var(--nm-line)", transition: "background 0.3s" }} />
                ))}
              </div>
              <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", marginBottom: "14px" }}>{t.firstTimeNote}</p>
              <button onClick={handleReset} className="nm-link">
                {t.cancelBtn}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recent shops */}
      {recentFps.length > 0 && !isDiscovering && (
        <div style={{ maxWidth: "420px", width: "100%", margin: "20px auto 0", padding: "0 16px" }}>
          <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "10px" }}>{t.recentShops}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {recentFps.map(r => (
              <button
                key={r.fps_id}
                onClick={() => { setFpsId(r.fps_id); router.push(dashboardUrl(r.fps_id, "", pickM, pickY)) }}
                className="nm-raised-sm nm-tap"
                style={{ display: "flex", alignItems: "center", gap: "12px", padding: "11px 14px", textAlign: "left" }}
              >
                <Icon name="shop" size={26} color="var(--nm-accent)" />
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", fontFamily: "monospace" }}>{r.fps_id}</p>
                  {r.name && <p style={{ fontSize: "14px", color: "var(--nm-text-muted)" }}>{r.name}{r.dist ? ` · ${r.dist}` : ""}</p>}
                </div>
                <span style={{ fontSize: "16px", color: "var(--nm-accent)", fontWeight: 700 }}>{L("See", "देखें")}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* How it works */}
      <section style={{ padding: "40px 20px", maxWidth: "560px", margin: "0 auto", width: "100%" }}>
        <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", textAlign: "center", marginBottom: "20px" }}>{t.howItWorks}</p>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {[
            { n: "1", title: t.howStep1Title, desc: t.howStep1Desc },
            { n: "2", title: t.howStep2Title, desc: t.howStep2Desc },
            { n: "3", title: t.howStep3Title, desc: t.howStep3Desc },
          ].map(s => (
            <div key={s.n} className="nm-raised-sm" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px" }}>
              <div className="nm-flat" style={{ width: "34px", height: "34px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", fontWeight: 800, color: "var(--nm-accent)", flexShrink: 0 }}>{s.n}</div>
              <div>
                <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)" }}>{s.title}</p>
                <p style={{ fontSize: "14px", color: "var(--nm-text-muted)" }}>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer style={{ background: "var(--nm-top)", color: "rgba(255,255,255,0.85)", textAlign: "center", padding: "16px 20px", fontSize: "14px", marginTop: "auto" }}>
        <p style={{ color: "white", fontWeight: 600, marginBottom: "2px" }}>DealerHisab</p>
        <p>{t.footerDisclaimer}</p>
      </footer>
    </main>
  )
}
