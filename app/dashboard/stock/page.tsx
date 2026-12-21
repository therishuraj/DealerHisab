"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useFpsId, useMonthParam, dashboardUrl } from "@/lib/useFpsId"
import type { Dealer, SchemeSplit, Stock, StockRegister } from "@/lib/types"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import TopBar from "@/components/TopBar"
import MonthPicker from "@/components/MonthPicker"
import CaptchaBox from "@/components/CaptchaBox"
import {
  fetchDealer, fetchStock, saveStock, fetchSchemeSplit, fetchIssuedHistory, fetchStockRegister, getSavedStockRegister,
} from "@/lib/api"

const kg = (n: number) => `${Math.round(n * 100) / 100 === Math.round(n) ? Math.round(n).toLocaleString("en-IN") : n.toFixed(2)} kg`

export default function StockPage() {
  const fps_id = useFpsId()
  const [month, year] = useMonthParam()
  const router = useRouter()
  const { lang, t } = useLang()
  const L = useL()

  const [dealer, setDealer] = useState<Dealer | null>(null)
  const [stock, setStock] = useState<Stock | null>(null)
  const [reg, setReg] = useState<StockRegister | null>(null)
  const [askCaptcha, setAskCaptcha] = useState(false)
  const [split, setSplit] = useState<SchemeSplit | null>(null)
  const [history, setHistory] = useState<{ month: number; year: number; wheat: number; rice: number; cards: number }[]>([])
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState("")

  const [wheatAllocated, setWheatAllocated] = useState("")
  const [wheatDist, setWheatDist] = useState("")
  const [riceAllocated, setRiceAllocated] = useState("")
  const [riceDist, setRiceDist] = useState("")
  const [notes, setNotes] = useState("")

  useEffect(() => {
    fetchDealer(fps_id).then(setDealer).catch(() => {})
  }, [fps_id])

  useEffect(() => {
    setSaveMsg("")
    setReg(null)
    setSplit(null)
    getSavedStockRegister(fps_id, month, year).then(r => { setReg(r ?? null); setAskCaptcha(!r) }).catch(() => setAskCaptcha(true))
    fetchSchemeSplit(fps_id, month, year).then(setSplit).catch(() => {})
    fetchIssuedHistory(fps_id, month, year, 3).then(setHistory).catch(() => {})
    fetchStock(fps_id, month, year).then(d => {
      setStock(d)
      setWheatAllocated(d.has_data ? String(d.wheat_allocated) : "")
      setWheatDist(d.has_data ? String(d.wheat_distributed) : "")
      setRiceAllocated(d.has_data ? String(d.rice_allocated) : "")
      setRiceDist(d.has_data ? String(d.rice_distributed) : "")
      setNotes(d.has_data ? d.notes || "" : "")
    }).catch(console.error)
  }, [fps_id, month, year])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setSaveMsg("")
    try {
      await saveStock({
        fps_id, month, year,
        wheat_allocated: parseFloat(wheatAllocated) || 0,
        wheat_distributed: parseFloat(wheatDist) || 0,
        rice_allocated: parseFloat(riceAllocated) || 0,
        rice_distributed: parseFloat(riceDist) || 0,
        notes,
      })
      setSaveMsg("✅ Saved")
      setStock(await fetchStock(fps_id, month, year))
    } catch (err) {
      setSaveMsg(`❌ ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const wheatBal = (parseFloat(wheatAllocated) || 0) - (parseFloat(wheatDist) || 0)
  const riceBal  = (parseFloat(riceAllocated) || 0) - (parseFloat(riceDist) || 0)
  const avg = history.length ? {
    wheat: Math.round(history.reduce((a, h) => a + h.wheat, 0) / history.length),
    rice: Math.round(history.reduce((a, h) => a + h.rice, 0) / history.length),
  } : null
  const card: React.CSSProperties = { padding: "14px" }
  const h: React.CSSProperties = { fontSize: "13px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "10px" }

  return (
    <div className="nm-surface min-h-screen">
      <TopBar fps={fps_id} fallback={dashboardUrl(fps_id, "", month, year)} title={t.stockRegisterNav} subtitle={dealer?.del_name || fps_id}
        right={<MonthPicker month={month} year={year} onChange={(m, y) => router.replace(dashboardUrl(fps_id, "stock", m, y))} />} />

      <div style={{ maxWidth: "680px", margin: "0 auto", padding: "16px 14px", display: "flex", flexDirection: "column", gap: "14px" }}>
        {/* Stock register from ePoS */}
        <div className="nm-raised" style={card}>
          <p style={h}>📦 {L("Stock left (ePoS register)", "बचा स्टॉक (ePoS रजिस्टर)", "Bacha stock (ePoS register)")} — {mName(month, lang)} {year}</p>
          {reg ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
                <Big label={`🌾 ${L("Wheat left", "गेहूं बचा", "Gehu bacha")}`} value={kg(reg.wheat_left)} neg={reg.wheat_left < 0} />
                <Big label={`🍚 ${L("Rice left", "चावल बचा", "Chawal bacha")}`} value={kg(reg.rice_left)} neg={reg.rice_left < 0} />
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", color: "var(--nm-text)" }}>
                  <thead>
                    <tr style={{ color: "var(--nm-text-faint)", textAlign: "right" }}>
                      <th style={{ textAlign: "left", padding: "4px" }}>{L("Item", "सामान", "Saamaan")}</th>
                      <th style={{ padding: "4px" }}>{L("Opening", "शुरुआती", "Shuru")}</th>
                      <th style={{ padding: "4px" }}>{L("Received", "मिला", "Aaya")}</th>
                      <th style={{ padding: "4px" }}>{L("Issued", "बांटा", "Baanta")}</th>
                      <th style={{ padding: "4px" }}>{L("Left", "बचा", "Bacha")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reg.lines.map(l => (
                      <tr key={l.item} style={{ borderTop: "1px solid var(--nm-shadow-dark)", textAlign: "right" }}>
                        <td style={{ textAlign: "left", padding: "5px 4px" }}>{l.item}</td>
                        <td style={{ padding: "5px 4px" }}>{l.opening}</td>
                        <td style={{ padding: "5px 4px" }}>{l.received}</td>
                        <td style={{ padding: "5px 4px" }}>{l.issued}</td>
                        <td style={{ padding: "5px 4px", fontWeight: 700, color: l.closing < 0 ? "var(--nm-red)" : undefined }}>{l.closing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", marginTop: "8px" }}>
                {L("All rice types are added together for “rice left”. ePoS updated", "“चावल बचा” में सभी तरह के चावल जोड़े गए हैं। ePoS अपडेट", "“Chawal bacha” mein sab tarah ke chawal jode gaye hain. ePoS update")}: {reg.refreshed || "—"} · {L("saved", "सेव", "save")}: {new Date(reg.fetched_at).toLocaleString()}
                {!askCaptcha && <> · <button onClick={() => setAskCaptcha(true)} style={{ background: "none", border: "none", color: "var(--nm-green)", textDecoration: "underline", fontSize: "10px", cursor: "pointer", padding: 0 }}>{L("Update", "अपडेट करें", "Update karein")}</button></>}
              </p>
            </>
          ) : (
            <p style={{ fontSize: "12px", color: "var(--nm-text-muted)", marginBottom: "8px" }}>
              {L("Not loaded yet for this month.", "इस महीने का अभी लोड नहीं हुआ।", "Is mahine ka abhi load nahi hua.")}
            </p>
          )}
          {askCaptcha && (
            <div style={{ marginTop: "8px" }}>
              <CaptchaBox fps={fps_id} submitLabel={L("Load", "लोड", "Load")} onSubmit={async (answer, salt) => {
                setReg(await fetchStockRegister(fps_id, month, year, answer, salt))
                setAskCaptcha(false)
              }} />
            </div>
          )}
        </div>

        {/* Distributed this month, by scheme (from the transactions) */}
        {split && (
          <div className="nm-raised-sm" style={card}>
            <p style={h}>{L("Given out this month (from transactions)", "इस महीने बांटा (लेन-देन से)", "Is mahine baanta (transaction se)")}</p>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr 1fr", gap: "6px 12px", fontSize: "12px", color: "var(--nm-text)" }}>
              <b />
              <b style={{ textAlign: "right" }}>{L("Cards", "कार्ड", "Card")}</b>
              <b style={{ textAlign: "right" }}>🌾 {L("Wheat", "गेहूं", "Gehu")}</b>
              <b style={{ textAlign: "right" }}>🍚 {L("Rice", "चावल", "Chawal")}</b>
              {(["PHH", "AAY"] as const).map(k => (
                <Row4 key={k} a={k} b={String(split[k].cards)} c={kg(split[k].wheat)} d={kg(split[k].rice)} />
              ))}
              <Row4 a={L("Total", "कुल", "Kul")} b={String(split.PHH.cards + split.AAY.cards)} c={kg(split.PHH.wheat + split.AAY.wheat)} d={kg(split.PHH.rice + split.AAY.rice)} bold />
            </div>
            <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", marginTop: "8px" }}>
              {L("The ePoS stock register does not split stock left by PHH/AAY, so only what was given out is shown per scheme.", "ePoS स्टॉक रजिस्टर में बचा स्टॉक PHH/AAY अलग नहीं दिखता, इसलिए योजना के हिसाब से सिर्फ बांटा हुआ दिखा रहे हैं।", "ePoS stock register mein bacha stock PHH/AAY alag nahi dikhta, isliye scheme ke hisaab se sirf baanta hua dikha rahe hain.")}
            </p>
          </div>
        )}

        {/* Estimate */}
        {avg && (
          <div className="nm-raised-sm" style={card}>
            <p style={{ ...h, color: "var(--nm-green)", marginBottom: "4px" }}>{t.predictionTitle}</p>
            <p style={{ fontSize: "11px", color: "var(--nm-text-muted)", marginBottom: "10px" }}>
              {L(`Average given out in the last ${history.length} months`, `पिछले ${history.length} महीने में औसत बांटा`, `Pichhle ${history.length} mahine mein ausat baanta`)}: {history.map(x => mName(x.month, lang).slice(0, 3)).join(", ")}
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <Big label={`🌾 ${L("Wheat", "गेहूं", "Gehu")}`} value={kg(avg.wheat)} />
              <Big label={`🍚 ${L("Rice", "चावल", "Chawal")}`} value={kg(avg.rice)} />
            </div>
          </div>
        )}

        {/* Manual entry (fallback) */}
        <details className="nm-raised" style={{ padding: "14px 16px" }} open={!!stock?.has_data}>
          <summary style={{ fontSize: "13px", fontWeight: 700, color: "var(--nm-text)", cursor: "pointer" }}>
            ✍ {L("Manual entry (if ePoS doesn't load)", "हाथ से भरें (अगर ePoS न चले)", "Haath se bharein (agar ePoS na chale)")}
          </summary>
          <div style={{ marginTop: "14px" }}>
          <div>
          <p style={{ fontWeight: 700, fontSize: "15px", color: "var(--nm-text)", marginBottom: "14px" }}>
            {mName(month, lang)} {year} {t.stockEntry}
          </p>

          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <FormField label={t.wheatAllocatedField} value={wheatAllocated} onChange={setWheatAllocated} />
              <FormField label={t.wheatDistField} value={wheatDist} onChange={setWheatDist} />
              <FormField label={t.riceAllocatedField} value={riceAllocated} onChange={setRiceAllocated} />
              <FormField label={t.riceDistField} value={riceDist} onChange={setRiceDist} />
            </div>

            {/* Live balance preview */}
            {(wheatAllocated || riceAllocated) && (
              <div className="nm-flat" style={{ padding: "10px 13px", display: "flex", gap: "20px" }}>
                <BalanceRow label={t.wheatBalance} val={wheatBal} />
                <BalanceRow label={t.riceBalance} val={riceBal} />
              </div>
            )}

            <div>
              <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--nm-text-muted)", display: "block", marginBottom: "5px" }}>{t.notesOptional}</label>
              <textarea
                className="nm-input"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder={t.notesPlaceholder}
                rows={2}
                style={{ resize: "none", fontSize: "13px" }}
              />
            </div>

            <button type="submit" disabled={saving} className="nm-btn-primary" style={{ padding: "13px", fontSize: "15px" }}>
              {saving ? t.savingBtn : t.saveBtn}
            </button>

            {saveMsg && (
              <p style={{ textAlign: "center", fontSize: "13px" }}>{saveMsg}</p>
            )}
          </form>
          </div>
          </div>
        </details>
      </div>
    </div>
  )
}

function Big({ label, value, neg }: { label: string; value: string; neg?: boolean }) {
  return (
    <div className="nm-flat" style={{ padding: "10px", textAlign: "center" }}>
      <p style={{ fontSize: "11px", color: "var(--nm-text-muted)", marginBottom: "3px" }}>{label}</p>
      <p style={{ fontSize: "20px", fontWeight: 800, color: neg ? "var(--nm-red)" : "var(--nm-green)" }}>{value}</p>
    </div>
  )
}

function Row4({ a, b, c, d, bold }: { a: string; b: string; c: string; d: string; bold?: boolean }) {
  const st: React.CSSProperties = { textAlign: "right", fontWeight: bold ? 800 : 500 }
  return <><span style={{ fontWeight: bold ? 800 : 600 }}>{a}</span><span style={st}>{b}</span><span style={st}>{c}</span><span style={st}>{d}</span></>
}



function FormField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--nm-text-muted)", display: "block", marginBottom: "5px" }}>{label}</label>
      <input
        className="nm-input"
        type="number" step="0.01" min="0"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="0.00"
        style={{ textAlign: "right", fontSize: "17px", fontWeight: 700, padding: "10px 12px" }}
      />
    </div>
  )
}

function BalanceRow({ label, val }: { label: string; val: number }) {
  return (
    <span style={{ fontSize: "12px", color: "var(--nm-text)" }}>
      {label}: <strong style={{ color: val < 0 ? "var(--nm-red)" : "var(--nm-green)" }}>{val.toFixed(1)} kg</strong>
    </span>
  )
}
