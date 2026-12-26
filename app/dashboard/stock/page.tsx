"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useFpsId, useMonthParam, dashboardUrl } from "@/lib/useFpsId"
import type { Dealer, SchemeSplit, Stock, StockRegister } from "@/lib/types"
import { useLang } from "@/lib/LanguageContext"
import { mName, mShort } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import Icon, { type IconName } from "@/components/Icon"
import Kg from "@/components/Kg"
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
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const [wheatAllocated, setWheatAllocated] = useState("")
  const [wheatDist, setWheatDist] = useState("")
  const [riceAllocated, setRiceAllocated] = useState("")
  const [riceDist, setRiceDist] = useState("")
  const [notes, setNotes] = useState("")

  useEffect(() => {
    fetchDealer(fps_id).then(setDealer).catch(() => {})
  }, [fps_id])

  useEffect(() => {
    setSaveMsg(null)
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
    setSaveMsg(null)
    try {
      await saveStock({
        fps_id, month, year,
        wheat_allocated: parseFloat(wheatAllocated) || 0,
        wheat_distributed: parseFloat(wheatDist) || 0,
        rice_allocated: parseFloat(riceAllocated) || 0,
        rice_distributed: parseFloat(riceDist) || 0,
        notes,
      })
      setSaveMsg({ ok: true, text: L("Saved", "सेव हुआ") })
      setStock(await fetchStock(fps_id, month, year))
    } catch (err) {
      setSaveMsg({ ok: false, text: err instanceof Error ? err.message : String(err) })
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
  const h: React.CSSProperties = { fontSize: "18px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "10px" }

  return (
    <div className="nm-surface min-h-screen">
      <TopBar fps={fps_id} fallback={dashboardUrl(fps_id, "", month, year)} title={t.stockRegisterNav} subtitle={dealer?.del_name || fps_id}
        right={<MonthPicker month={month} year={year} onChange={(m, y) => router.replace(dashboardUrl(fps_id, "stock", m, y))} />} />

      <div style={{ maxWidth: "680px", margin: "0 auto", padding: "16px 14px", display: "flex", flexDirection: "column", gap: "14px" }}>
        {/* Stock register from ePoS */}
        <div className="nm-raised" style={card}>
          <p style={h}><Icon name="box" size={22} color="var(--nm-accent)" /> {L("Stock left (ePoS register)", "बचा स्टॉक (ePoS रजिस्टर)")} — {mName(month, lang)} {year}</p>
          {reg ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
                <Big icon="wheat" label={L("Wheat left", "गेहूं बचा")} value={reg.wheat_left} color="var(--nm-wheat)" />
                <Big icon="bowl" label={L("Rice left", "चावल बचा")} value={reg.rice_left} color="var(--nm-rice)" />
              </div>
              {/* One block per item: its name on a full line, then the numbers in equal columns */}
              {reg.lines.filter(l => l.opening || l.received || l.issued || l.closing).map(l => (
                <div key={l.item} style={{ borderTop: "1px solid var(--nm-line)", padding: "10px 0" }}>
                  <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", marginBottom: "6px" }}>{l.item} <span style={{ fontWeight: 500, color: "var(--nm-text-faint)" }}>(kg)</span></p>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px" }}>
                    <Cell4 label={L("Opening", "शुरुआती")} value={l.opening} />
                    <Cell4 label={L("Received", "मिला")} value={l.received} />
                    <Cell4 label={L("Issued", "बांटा")} value={l.issued} />
                    <Cell4 label={L("Left", "बचा")} value={l.closing} bold />
                  </div>
                </div>
              ))}
              <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", marginTop: "8px" }}>
                {L("All rice types are added together for “rice left”. ePoS updated", "“चावल बचा” में सभी तरह के चावल जोड़े गए हैं। ePoS अपडेट")}: {reg.refreshed || "—"} · {L("saved", "सेव")}: {new Date(reg.fetched_at).toLocaleString()}
              </p>
              {!askCaptcha && (
                <button onClick={() => setAskCaptcha(true)} className="nm-btn-secondary" style={{ width: "100%", padding: "10px", marginTop: "10px", fontSize: "16px" }}>
                  <Icon name="refresh" size={18} /> {L("Update", "अपडेट करें")}
                </button>
              )}
            </>
          ) : (
            <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", marginBottom: "8px" }}>
              {L("Not loaded yet for this month.", "इस महीने का अभी लोड नहीं हुआ।")}
            </p>
          )}
          {askCaptcha && (
            <div style={{ marginTop: "8px" }}>
              <CaptchaBox fps={fps_id} submitLabel={L("Load", "लोड")} onSubmit={async (answer, salt) => {
                setReg(await fetchStockRegister(fps_id, month, year, answer, salt))
                setAskCaptcha(false)
              }} />
            </div>
          )}
        </div>

        {/* Distributed this month, by scheme (from the transactions) */}
        {split && (
          <div className="nm-raised-sm" style={card}>
            <p style={h}>{L("Given out this month (from transactions)", "इस महीने बांटा (लेन-देन से)")}</p>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr 1fr", gap: "6px 12px", fontSize: "14px", color: "var(--nm-text)" }}>
              <b />
              <b style={{ textAlign: "right" }}>{L("Cards", "कार्ड")}</b>
              <b style={{ textAlign: "right" }}><Icon name="wheat" size={16} color="var(--nm-wheat)" /> {L("Wheat", "गेहूं")}</b>
              <b style={{ textAlign: "right" }}><Icon name="bowl" size={16} color="var(--nm-rice)" /> {L("Rice", "चावल")}</b>
              {(["PHH", "AAY"] as const).map(k => (
                <Row4 key={k} a={k} b={String(split[k].cards)} c={kg(split[k].wheat)} d={kg(split[k].rice)} />
              ))}
              <Row4 a={L("Total", "कुल")} b={String(split.PHH.cards + split.AAY.cards)} c={kg(split.PHH.wheat + split.AAY.wheat)} d={kg(split.PHH.rice + split.AAY.rice)} bold />
            </div>
            <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", marginTop: "8px" }}>
              {L("The ePoS stock register does not split stock left by PHH/AAY, so only what was given out is shown per scheme.", "ePoS स्टॉक रजिस्टर में बचा स्टॉक PHH/AAY अलग नहीं दिखता, इसलिए योजना के हिसाब से सिर्फ बांटा हुआ दिखा रहे हैं।")}
            </p>
          </div>
        )}

        {/* Estimate */}
        {avg && (
          <div className="nm-raised-sm" style={card}>
            <p style={{ ...h, marginBottom: "4px" }}><Icon name="chart" size={22} color="var(--nm-accent)" /> {t.predictionTitle}</p>
            <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", marginBottom: "10px" }}>
              {L(`Average given out in the last ${history.length} months`, `पिछले ${history.length} महीने में औसत बांटा`)}: {history.map(x => mShort(x.month, lang)).join(", ")}
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <Big icon="wheat" label={L("Wheat", "गेहूं")} value={avg.wheat} color="var(--nm-wheat)" />
              <Big icon="bowl" label={L("Rice", "चावल")} value={avg.rice} color="var(--nm-rice)" />
            </div>
          </div>
        )}

        {/* Manual entry (fallback) */}
        <details className="nm-raised" style={{ padding: "14px 16px" }} open={!!stock?.has_data}>
          <summary style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", cursor: "pointer", minHeight: "44px", lineHeight: "44px", margin: "-8px 0" }}>
            <Icon name="pencil" /> {L("Manual entry (if ePoS doesn't load)", "हाथ से भरें (अगर ePoS न चले)")}
          </summary>
          <div style={{ marginTop: "14px" }}>
          <div>
          <p style={{ fontWeight: 700, fontSize: "18px", color: "var(--nm-text)", marginBottom: "14px" }}>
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
              <label style={{ fontSize: "14px", fontWeight: 600, color: "var(--nm-text-muted)", display: "block", marginBottom: "5px" }}>{t.notesOptional}</label>
              <textarea
                className="nm-input"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder={t.notesPlaceholder}
                rows={2}
                style={{ resize: "none", fontSize: "16px" }}
              />
            </div>

            <button type="submit" disabled={saving} className="nm-btn-primary" style={{ padding: "13px", fontSize: "16px" }}>
              {saving ? t.savingBtn : t.saveBtn}
            </button>

            {saveMsg && (
              <p role="status" style={{ textAlign: "center", fontSize: "16px" }}><Icon name={saveMsg.ok ? "check" : "cross"} color={saveMsg.ok ? "var(--nm-mila-fg)" : "var(--nm-red)"} /> {saveMsg.text}</p>
            )}
          </form>
          </div>
          </div>
        </details>
      </div>
    </div>
  )
}

function Cell4({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <div style={{ minWidth: 0 }}>
      <p style={{ fontSize: "14px", color: "var(--nm-text-muted)" }}>{label}</p>
      <p style={{ fontSize: "16px", fontWeight: bold ? 800 : 600, fontVariantNumeric: "tabular-nums", color: value < 0 ? "var(--nm-red)" : "var(--nm-text)" }}>
        {value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
      </p>
    </div>
  )
}

function Big({ icon, label, value, color }: { icon: IconName; label: string; value: number; color: string }) {
  return (
    <div className="nm-flat" style={{ padding: "12px 8px", textAlign: "center" }}>
      <p style={{ fontSize: "14px", color: "var(--nm-text-muted)", marginBottom: "3px" }}><Icon name={icon} size={18} color={color} /> {label}</p>
      <Kg n={value} color={color} />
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
      <label style={{ fontSize: "14px", fontWeight: 600, color: "var(--nm-text-muted)", display: "block", marginBottom: "5px" }}>{label}</label>
      <input
        className="nm-input"
        type="number" step="0.01" min="0"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="0.00"
        style={{ textAlign: "right", fontSize: "18px", fontWeight: 700, padding: "10px 12px" }}
      />
    </div>
  )
}

function BalanceRow({ label, val }: { label: string; val: number }) {
  return (
    <span style={{ fontSize: "14px", color: "var(--nm-text)" }}>
      {label}: <strong style={{ color: val < 0 ? "var(--nm-red)" : "var(--nm-mila-fg)" }}>{val.toFixed(1)} kg</strong>
    </span>
  )
}
