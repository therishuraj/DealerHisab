"use client"
// The numbers at the top of the dashboard:
//   row 1: Mila and Vitran %
//   "Registered cards" row: registered on ePoS, and Baaki against that
//   "Last N months" row: unique cards seen, and the Baaki list count
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { prevMonth } from "@/lib/logic"
import { baseMonths } from "@/lib/prefs"
import { useL } from "@/lib/tr"
import type { Stats } from "@/lib/types"
import { shortDate } from "./CardList"
import OldNumbers from "./OldNumbers"

function Tile({ label, value, suffix = "", sub, tone = "default", onClick }: {
  label: string; value: number | string | null; suffix?: string; sub?: string
  tone?: "default" | "success" | "warning"; onClick?: () => void
}) {
  const color = { default: "var(--nm-text)", success: "#2d6a4f", warning: "#c05621" }[tone]
  return (
    <div className="nm-raised-sm" onClick={onClick} role={onClick ? "button" : undefined}
      style={{ padding: "12px", cursor: onClick ? "pointer" : undefined }}>
      <p style={{ fontSize: "9px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "var(--nm-text-muted)", marginBottom: "4px" }}>{label}</p>
      <p style={{ fontSize: "24px", fontWeight: 800, lineHeight: 1, color }}>
        {value !== null && value !== undefined ? `${value}${suffix}` : "—"}
        {onClick && <span style={{ fontSize: "12px", marginLeft: "6px", color: "var(--nm-green)" }}>→</span>}
      </p>
      {sub && <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", marginTop: "4px", lineHeight: 1.35 }}>{sub}</p>}
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p style={{ fontSize: "11px", fontWeight: 700, color: "var(--nm-text-muted)", margin: "2px 2px 6px" }}>{title}</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>{children}</div>
    </div>
  )
}

export default function StatCards({ stats, onBaakiClick }: { stats: Stats | null; onBaakiClick?: () => void }) {
  const { lang } = useLang()
  const L = useL()

  if (!stats) {
    return (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        {[0, 1, 2, 3].map(i => <div key={i} className="nm-raised-sm" style={{ height: "72px" }} />)}
      </div>
    )
  }

  const p = stats.portal
  const matches = p && p.avail_cards === stats.mila_cards && p.avail_trans === stats.mila_txns
  // ePoS makes its own summary some days late; the transactions here are newer.
  const older = p?.as_of && p.avail_trans < stats.mila_txns ? shortDate(p.as_of) : ""
  const months: string[] = []
  let [m, y] = [stats.month, stats.year]
  for (let i = 0; i < baseMonths(stats.base); i++) { [m, y] = prevMonth(m, y); months.unshift(mName(m, lang).slice(0, 3)) }
  const range = months.length > 1 ? `${months[0]}–${months[months.length - 1]}` : months[0]
  // In December 2026 the older months have old card numbers, so only the uploaded list counts.
  const onlyList = stats.base === "registered" || (stats.list_used > 0 && stats.old_numbers >= baseMonths(stats.base))
  const baseTitle = onlyList
    ? L("By your uploaded RC list", "आपकी अपलोड की गई RC सूची के हिसाब से")
    : stats.list_used
    ? L(`By your RC list and the last ${baseMonths(stats.base)} months (${range})`, `आपकी RC सूची और पिछले ${baseMonths(stats.base)} महीने (${range}) के हिसाब से`)
    : L(`By the last ${baseMonths(stats.base)} months (${range})`, `पिछले ${baseMonths(stats.base)} महीने (${range}) के हिसाब से`)

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        <Tile label={L("Mila (cards)", "मिला (कार्ड)")} value={stats.mila_cards} tone="success"
          sub={`${stats.mila_txns} ${L("transactions", "लेन-देन")}${stats.repeat_cards ? ` · ${stats.repeat_cards} ${L("came 2+ times", "2+ बार आए")}` : ""}`} />
        <Tile label={L("Distribution", "वितरण")} value={stats.distribution_pct} suffix="%"
          tone={stats.distribution_pct >= 80 ? "success" : "warning"}
          sub={`${stats.mila_cards} / ${stats.registered} ${L("registered", "रजिस्टर्ड")}`} />
      </div>

      <Group title={L("By registered cards (ePoS)", "रजिस्टर्ड कार्ड के हिसाब से (ePoS)")}>
        <Tile label={L("Registered", "रजिस्टर्ड")} value={stats.registered}
          sub={L("Cards of your shop on ePoS", "ePoS पर आपकी दुकान के कार्ड")} />
        <Tile label={L("Baaki", "बाकी")} value={stats.baaki_registered} tone="warning"
          sub={stats.own_collected === null || !p
            ? L("ePoS numbers not available", "ePoS आंकड़े नहीं मिले")
            : `${stats.registered} − ${stats.own_collected} ${L("own cards came", "अपने कार्ड आए")} (${p.avail_cards} − ${p.avail_port_cards} ${L("other-shop", "दूसरी दुकान")})`} />
      </Group>

      {!stats.list_available && stats.old_numbers > 0 ? <OldNumbers base={stats.base} /> : <Group title={baseTitle}>
        <Tile label={onlyList ? L("Cards in list", "सूची में कार्ड") : L("Unique cards", "अलग-अलग कार्ड")} value={stats.base_total ?? "…"}
          sub={onlyList ? undefined : stats.list_used ? L(`Your list has ${stats.list_used}`, `आपकी सूची में ${stats.list_used}`) : stats.old_numbers ? L(`Only ${baseMonths(stats.base) - stats.old_numbers} of ${baseMonths(stats.base)} months: earlier ones have old card numbers`, `${baseMonths(stats.base)} में से ${baseMonths(stats.base) - stats.old_numbers} महीने: पहले के महीनों में पुराने कार्ड नंबर हैं`) : L(`Came at least once in ${range}`, `${range} में कम से कम एक बार आए`)} />
        <Tile label={L("Baaki", "बाकी")} value={stats.baaki ?? "…"} tone={stats.baaki === null ? undefined : stats.baaki > 0 ? "warning" : "success"} onClick={onBaakiClick}
          sub={stats.baaki === null || stats.base_total === null
            ? L("Checking older months…", "पिछले महीने देख रहे हैं…")
            : stats.elsewhere
            ? `${stats.base_total} − ${stats.base_total - stats.baaki - stats.elsewhere} ${L("came", "आए")} − ${stats.elsewhere} ${L("other shop", "दूसरी दुकान")} = ${stats.baaki}`
            : `${stats.base_total} − ${L("came this month", "इस महीने आए")} = ${stats.baaki}`} />
      </Group>}

      <p style={{ fontSize: "10px", color: "var(--nm-text-faint)", lineHeight: 1.5, padding: "0 2px" }}>
        {p && (matches
          ? `✓ ${L("Matches ePoS", "ePoS से मेल खाता है")}: ${p.avail_cards} ${L("cards", "कार्ड")} · ${p.avail_trans} ${L("transactions", "लेन-देन")}. `
          : older ? `ℹ ${L(`ePoS's own summary is only up to ${older}`, `ePoS का अपना सारांश ${older} तक का ही है`)}: ${p.avail_cards} ${L("cards", "कार्ड")} · ${p.avail_trans} ${L("transactions", "लेन-देन")}. `
          : `⚠ ePoS: ${p.avail_cards} ${L("cards", "कार्ड")} · ${p.avail_trans} ${L("transactions", "लेन-देन")} — ${L("tap 🔄 to refresh", "🔄 दबाकर ताज़ा करें")}. `)}
        {L("A card that came twice (e.g. wheat one day, rice another) counts once in Mila.", "जो कार्ड दो बार आया (जैसे एक दिन गेहूं, दूसरे दिन चावल) वो मिला में एक ही गिना जाता है।")}
      </p>
    </div>
  )
}
