"use client"
// The numbers at the top of the dashboard: Mila and Baaki, then what Baaki is
// counted from and how many took ration at another shop. When there is nothing
// to count Baaki from, its box asks for the RC list instead of a number.
import { useCallback, useState } from "react"
import { useLang } from "@/lib/LanguageContext"
import { mShort } from "@/lib/i18n"
import { prevMonth } from "@/lib/logic"
import { baseMonths } from "@/lib/prefs"
import { useL } from "@/lib/tr"
import type { Stats } from "@/lib/types"
import { shortDate } from "./CardList"
import Sheet from "./Sheet"

// Full class names, so Tailwind keeps them in the build.
const TONE = { mila: "nm-tile nm-tile-mila", baaki: "nm-tile nm-tile-baaki", shop: "nm-tile nm-tile-shop" }

function Tile({ label, value, sub, tone, onClick, onInfo }: {
  label: string; value: string | number | null; sub?: string; tone?: "mila" | "baaki" | "shop"; onClick?: () => void; onInfo?: () => void
}) {
  const L = useL()
  const body = (
    <>
      <span style={{ display: "block", fontSize: "14px", fontWeight: 700, color: "var(--nm-tint-label)", marginBottom: "5px" }}>{label}</span>
      <span style={{ display: "block", fontSize: typeof value === "string" && value.length > 4 ? "18px" : "30px", fontWeight: 800, lineHeight: 1.2 }}>
        {value}{onClick && typeof value === "number" && <span style={{ fontSize: "15px", fontWeight: 700, marginLeft: "10px" }}>{L("See", "देखें")}</span>}
      </span>
      {sub && <span style={{ display: "block", fontSize: "13px", color: "var(--nm-tint-label)", marginTop: "6px", lineHeight: 1.4 }}>{sub}</span>}
    </>
  )
  const cls = tone ? TONE[tone] : "nm-tile"
  if (onClick) return <button onClick={onClick} className={cls} style={{ cursor: "pointer" }}>{body}</button>
  return (
    <div className={cls} style={{ position: "relative" }}>
      {body}
      {onInfo && (
        <button onClick={onInfo} aria-label={L("About this number", "इस नंबर की जानकारी")}
          style={{ position: "absolute", top: 0, right: 0, width: "48px", height: "48px", display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", color: "var(--nm-tint-label)", cursor: "pointer" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" /><path d="M12 11v5.5" /><path d="M12 7.4v.1" strokeWidth="2.6" />
          </svg>
        </button>
      )}
    </div>
  )
}

export default function StatCards({ stats, onBaakiClick }: { stats: Stats | null; onBaakiClick?: () => void }) {
  const { lang } = useLang()
  const L = useL()
  const [info, setInfo] = useState(false)
  const closeInfo = useCallback(() => setInfo(false), [])
  const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }

  if (!stats) return <div style={grid}>{[0, 1].map(i => <div key={i} className="nm-tile" style={{ height: "104px" }} />)}</div>

  const p = stats.portal
  const matches = p && p.avail_cards === stats.mila_cards && p.avail_trans === stats.mila_txns
  // ePoS makes its own summary some days late; the transactions here are newer.
  const older = p?.as_of && p.avail_trans < stats.mila_txns ? shortDate(p.as_of) : ""
  const epos = p ? `${p.avail_cards} ${L("cards", "कार्ड")} · ${p.avail_trans} ${L("transactions", "लेन-देन")}` : ""

  // Months counted in Baaki. In December 2026 the older months have old card numbers, so only the uploaded list counts.
  const n = stats.base === "registered" ? 0 : Math.max(0, baseMonths(stats.base) - stats.old_numbers)
  const months: string[] = []
  let [m, y] = [stats.month, stats.year]
  for (let i = 0; i < n; i++) { [m, y] = prevMonth(m, y); months.unshift(mShort(m, lang)) }
  const range = months.length > 1 ? `${months[0]}–${months[months.length - 1]}` : months[0] ?? ""
  const loading = stats.baaki === null || stats.base_total === null
  const came = loading ? 0 : stats.base_total! - stats.baaki! - (stats.elsewhere ?? 0)

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div style={grid}>
        <Tile tone="mila" label={L("Mila (cards)", "मिला (कार्ड)")} value={stats.mila_cards} onInfo={() => setInfo(true)}
          sub={`${stats.mila_txns} ${L("transactions", "लेन-देन")}${stats.repeat_cards ? ` · ${L(`${stats.repeat_cards} came more than once`, `${stats.repeat_cards} कार्ड एक से ज़्यादा बार आए`)}` : ""}`} />
        {!stats.list_available
          ? <Tile tone="baaki" label={L("Baaki", "बाकी")} onClick={onBaakiClick}
              value={L("Upload RC list", "RC सूची अपलोड करें")}
              sub={L("Then the right Baaki shows here", "फिर सही बाकी यहां दिखेगा")} />
          : <Tile tone="baaki" label={L("Baaki", "बाकी")} value={stats.baaki ?? "…"} onClick={onBaakiClick}
              sub={loading ? L("Checking older months…", "पिछले महीने देख रहे हैं…")
                : `${stats.base_total} − ${came} ${L("came", "आए")}${stats.elsewhere ? ` − ${stats.elsewhere} ${L("other shop", "दूसरी दुकान")}` : ""}`} />}
        {stats.list_available && !loading && <>
          <Tile label={n ? L("Different cards", "अलग-अलग कार्ड") : L("Cards in your list", "आपकी सूची में कार्ड")} value={stats.base_total}
            sub={[
              n ? L(`Came in ${range}`, `${range} में आए`) : "",
              n && stats.list_used ? L(`with your RC list (${stats.list_used})`, `आपकी RC सूची (${stats.list_used}) के साथ`) : "",
            ].filter(Boolean).join(", ") || L("The RC list you uploaded", "आपकी अपलोड की गई RC सूची")} />
          {stats.checked || stats.elsewhere
            ? <Tile tone="shop" label={L("Taken at other shop", "दूसरी दुकान से लिया")} value={stats.elsewhere} sub={L("Not counted in Baaki", "बाकी में नहीं गिने")} />
            : <Tile tone="shop" label={L("Taken at other shop", "दूसरी दुकान से लिया")} onClick={onBaakiClick}
                value={L("Check", "जाँच करें")}
                sub={L("Not checked yet", "अभी जाँच नहीं हुई")} />}
        </>}
      </div>

      {/* Information is behind the ⓘ in the Mila box; only a real difference with ePoS is shown here. */}
      {p && !matches && !older && (
        <p style={{ fontSize: "14px", color: "var(--nm-text-faint)", lineHeight: 1.5, padding: "0 2px" }}>
          ⚠ ePoS: {epos} — {L("tap refresh at the top", "ऊपर ताज़ा करें दबाएं")}.
        </p>
      )}
      {info && (
        <Sheet title={L("Mila (cards)", "मिला (कार्ड)")} onClose={closeInfo}>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", fontSize: "16px", lineHeight: 1.5, color: "var(--nm-text)" }}>
            {p && (matches || older) && (
              <p>{matches
                ? `✓ ${L("Matches ePoS", "ePoS से मेल खाता है")}: ${epos}.`
                : `${L(`ePoS's own summary is only up to ${older}`, `ePoS का अपना सारांश ${older} तक का ही है`)}: ${epos}.`}</p>
            )}
            <p>{L("A card that came twice (e.g. wheat one day, rice another) counts once in Mila.", "जो कार्ड दो बार आया (जैसे एक दिन गेहूं, दूसरे दिन चावल) वो मिला में एक ही गिना जाता है।")}</p>
          </div>
        </Sheet>
      )}
    </div>
  )
}
