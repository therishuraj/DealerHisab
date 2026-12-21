"use client"
// Popup for one ration card: every visit this month (from the list already
// loaded, no extra request), plus full details from ePoS on request (needs a
// captcha), plus the saved phone number with Call / WhatsApp.
import { useEffect, useState } from "react"
import { isoDate } from "@/lib/logic"
import { ensureTx, fetchRcDetails, getPhone, getSavedRc, markElsewhere, unmarkElsewhere } from "@/lib/api"
import { useLang } from "@/lib/LanguageContext"
import { mName } from "@/lib/i18n"
import { useL } from "@/lib/tr"
import type { Elsewhere, PendingItem, RcDetails, TxRow } from "@/lib/types"
import Sheet from "./Sheet"
import CaptchaBox from "./CaptchaBox"
import { ContactIcons, PhoneEditor } from "./Contact"
import { shortDate } from "./CardList"

export default function RcSheet({ fps, rc, scheme, month, year, row: givenRow, name, shop, item, onClose, onChanged }: {
  fps: string
  rc: string
  scheme?: string
  month: number
  year: number
  row?: TxRow          // Mila: this month's visits (looked up if not given)
  name?: string
  shop: string
  onClose: () => void
  onChanged?: () => void  // phone or details saved
  item?: PendingItem      // Baaki: where the card stands (other shop, manual mark)
}) {
  const { lang } = useLang()
  const L = useL()
  const [details, setDetails] = useState<RcDetails | null>(null)
  const [askCaptcha, setAskCaptcha] = useState(false)
  const [phone, setPhone] = useState("")
  const [editPhone, setEditPhone] = useState(false)
  const [row, setRow] = useState<TxRow | undefined>(givenRow)
  const [el, setEl] = useState<Elsewhere | undefined>(item?.elsewhere)
  const [looked, setLooked] = useState(!!givenRow)

  useEffect(() => {
    getSavedRc(fps, rc, month, year).then(d => setDetails(d ?? null)).catch(() => {})
    getPhone(fps, rc).then(setPhone).catch(() => {})
    if (!givenRow) ensureTx(fps, month, year).then(rows => { setRow(rows.find(r => r.card_number === rc)); setLooked(true) }).catch(() => setLooked(true))
  }, [fps, rc, month, year, givenRow])

  // Fresh card details showing a collection at another shop update the status at once.
  useEffect(() => {
    const other = details?.txns.find(t => t.fps && t.fps !== fps)
    if (other) setEl({ other_fps: other.fps, date: isoDate(other.date), wheat: 0, rice: 0, source: "details" })
  }, [details, fps])

  const authName = (a: string) => a === "F" ? L("Finger", "अंगूठा", "Finger") : a === "I" ? L("Iris", "आँख (आईरिस)", "Iris (aankh)") : a || "—"
  const headName = details?.members[0]?.name || (name && name !== "—" ? name : "")
  const left = details?.entitlement.filter(e => e.left > 0) ?? []

  return (
    <Sheet onClose={onClose} title={
      <span>
        <span style={{ fontFamily: "monospace" }}>{rc}</span>
        {(scheme || details?.scheme) && <span className={(scheme || details?.scheme) === "AAY" ? "nm-badge-orange" : "nm-badge-green"} style={{ marginLeft: "8px", fontSize: "10px" }}>{scheme || details?.scheme}</span>}
        {headName && <span style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--nm-text-muted)" }}>{headName}</span>}
      </span>
    }>
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {/* Phone */}
        <div className="nm-flat" style={{ padding: "10px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ flex: 1, fontSize: "13px", color: "var(--nm-text)" }}>
            📱 {phone ? <b style={{ fontFamily: "monospace" }}>{phone}</b> : <span style={{ color: "var(--nm-text-faint)" }}>{L("No number saved", "कोई नंबर नहीं", "Koi number nahi")}</span>}
          </span>
          {phone && <ContactIcons phone={phone} rc={rc} name={headName} month={month} year={year} shop={shop} onAdd={() => setEditPhone(true)} />}
          <button onClick={() => setEditPhone(v => !v)} className="nm-btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }}>
            {phone ? L("Change", "बदलें", "Badlein") : `+ ${L("Number", "नंबर", "Number")}`}
          </button>
        </div>
        {editPhone && (
          <PhoneEditor fps={fps} rc={rc} current={phone} name={headName}
            onDone={p => { setPhone(p); setEditPhone(false); onChanged?.() }} />
        )}

        {/* Took ration at another shop? */}
        {looked && !row && (
          el ? (
            <div className="nm-flat" style={{ padding: "10px 12px", fontSize: "12px", color: "var(--nm-text)", display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ flex: 1 }}>
                🏪 <b>{L("Taken at another shop", "दूसरी दुकान से लिया", "Dusri dukaan se liya")}</b>
                {el.other_fps && <> · FPS <span style={{ fontFamily: "monospace" }}>{el.other_fps}</span></>}
                {el.date && <> · {shortDate(el.date)}</>}
                {(el.wheat > 0 || el.rice > 0) && <> · 🌾 {el.wheat} kg · 🍚 {el.rice} kg</>}
                <span style={{ display: "block", fontSize: "10px", color: "var(--nm-text-faint)" }}>
                  {el.source === "details" ? L("From card details on ePoS", "ePoS कार्ड विवरण से", "ePoS card details se")
                    : el.source === "scan" ? L("Found in a nearby shop's ePoS list", "पास की दुकान की ePoS सूची में मिला", "Paas ki dukaan ki ePoS list mein mila")
                    : L("Marked by you", "आपने चुना", "Aapne chuna")}
                </span>
              </span>
              {el.source === "manual" && (
                <button className="nm-btn-secondary" style={{ padding: "5px 9px", fontSize: "11px" }}
                  onClick={async () => { await unmarkElsewhere(fps, rc, month, year); setEl(undefined); onChanged?.() }}>
                  {L("Undo", "वापस", "Undo")}
                </button>
              )}
            </div>
          ) : (
            <>
              {item?.manual_conflict && (
                <p className="nm-stale" style={{ borderRadius: "10px" }}>
                  ⚠ {L("You marked this card as taken at another shop, but ePoS card details show nothing taken yet.", "आपने इसे दूसरी दुकान से लिया चुना था, पर ePoS विवरण में अभी तक कुछ नहीं लिया।", "Aapne ise dusri dukaan se liya chuna tha, par ePoS details ke hisaab se abhi tak nahi liya.")}
                </p>
              )}
              <button className="nm-btn-secondary" style={{ padding: "10px", fontSize: "13px" }}
                onClick={async () => {
                  if (!confirm(L(`Move RC ${rc} to "Taken at another shop"?`, `RC ${rc} को "दूसरी दुकान से लिया" में डालें?`, `RC ${rc} ko "Dusri dukaan se liya" mein daalein?`))) return
                  await markElsewhere(fps, rc, month, year)
                  setEl({ other_fps: "", date: "", wheat: 0, rice: 0, source: "manual" })
                  onChanged?.()
                }}>
                🏪 {L("Taken at another shop", "दूसरी दुकान से लिया", "Dusri dukaan se liya")}
              </button>
            </>
          )
        )}

        {/* This month's visits */}
        <Section title={`${mName(month, lang)} ${year} — ${row ? `${row.txns.length} ${L(row.txns.length === 1 ? "visit" : "visits", "बार आए", "baar aaye")}` : L("did not come yet", "अभी नहीं आए", "abhi nahi aaye")}`}>
          {row ? (
            <>
              {row.txns.map((t, i) => (
                <div key={t.txn_id || i} className="nm-flat" style={{ padding: "9px 11px", fontSize: "12px", display: "grid", gridTemplateColumns: "1fr auto", rowGap: "3px", columnGap: "8px" }}>
                  <b style={{ color: "var(--nm-text)" }}>{shortDate(t.date)} {t.time && `· ${t.time}`}</b>
                  <span style={{ textAlign: "right", color: "var(--nm-text)" }}>🌾 {t.wheat} kg · 🍚 {t.rice} kg</span>
                  <span style={{ color: "var(--nm-text-muted)" }}>{L("Receipt", "रसीद", "Raseed")}: {t.receipt_id || "—"}</span>
                  <span style={{ textAlign: "right", color: "var(--nm-text-muted)" }}>{authName(t.auth)}</span>
                  {t.linked_fps && t.linked_fps !== fps && (
                    <span style={{ gridColumn: "1 / -1", color: "var(--nm-text-faint)" }}>
                      {t.linked_fps.toLowerCase() === "self" ? L("Own shop card", "अपनी दुकान का कार्ड", "Apni dukaan ka card") : `${L("Card's shop (ePoS)", "कार्ड की दुकान (ePoS)", "Card ki dukaan (ePoS)")}: ${t.linked_fps}`}
                    </span>
                  )}
                </div>
              ))}
              {row.txns.length > 1 && (
                <p style={{ fontSize: "12px", fontWeight: 700, color: "var(--nm-text)" }}>
                  {L("Total", "कुल", "Kul")}: 🌾 {row.wheat} kg · 🍚 {row.rice} kg
                </p>
              )}
            </>
          ) : (
            <p style={{ fontSize: "12px", color: "var(--nm-text-muted)" }}>{L("No collection this month.", "इस महीने राशन नहीं लिया।", "Is mahine ration nahi liya.")}</p>
          )}
        </Section>

        {/* Full details from ePoS */}
        {details ? (
          <>
            <Section title={L("Ration this month", "इस महीने का राशन", "Is mahine ka ration")}>
              {left.length > 0 && <span className="nm-badge-orange" style={{ alignSelf: "flex-start" }}>⚠ {L("Partly collected — ration still left", "अधूरा — राशन बाकी है", "Adhura — ration baaki hai")}</span>}
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: "4px 12px", fontSize: "12px" }}>
                <b>{L("Item", "सामान", "Saamaan")}</b><b style={{ textAlign: "right" }}>{L("Entitled", "हक़", "Hak")}</b><b style={{ textAlign: "right" }}>{L("Left", "बाकी", "Baaki")}</b>
                {details.entitlement.map(e => (
                  <Row3 key={e.item} a={e.item} b={`${e.allocated} ${e.unit}`} c={`${e.left} ${e.unit}`} warn={e.left > 0} />
                ))}
              </div>
            </Section>

            <Section title={`${L("Members", "सदस्य", "Sadasya")} (${details.members.length})`}>
              {details.members.map((m, i) => (
                <div key={i} className="nm-flat" style={{ padding: "8px 11px", fontSize: "12px", display: "flex", flexWrap: "wrap", gap: "4px 10px", alignItems: "center" }}>
                  <b style={{ color: "var(--nm-text)" }}>{m.name || "—"}</b>
                  <span style={{ color: "var(--nm-text-muted)" }}>{[m.age && `${m.age} ${L("yrs", "वर्ष", "saal")}`, m.gender].filter(Boolean).join(" · ")}</span>
                  {m.mobile && <span style={{ fontFamily: "monospace", color: "var(--nm-text-muted)" }}>📱 {m.mobile}</span>}
                  <span className={m.seeded ? "nm-badge-green" : "nm-badge-orange"} style={{ fontSize: "9px" }}>{m.seeded ? "Aadhaar ✓" : L("Aadhaar not seeded", "आधार नहीं जुड़ा", "Aadhaar nahi juda")}</span>
                  {m.ekyc && <span className="nm-badge-green" style={{ fontSize: "9px" }}>eKYC ✓</span>}
                  {!m.active && <span className="nm-badge-orange" style={{ fontSize: "9px" }}>{L("Inactive", "निष्क्रिय", "Inactive")}</span>}
                </div>
              ))}
            </Section>

            {details.auths.length > 0 && (
              <Section title={L("Authentication attempts", "प्रमाणीकरण", "Authentication")}>
                {details.auths.map((a, i) => (
                  <div key={i} style={{ fontSize: "12px", color: "var(--nm-text-muted)" }}>
                    {a.ok ? "✅" : "❌"} {a.date} · {a.type} · {a.member}{a.message ? ` · ${a.message}` : ""}
                  </div>
                ))}
              </Section>
            )}
            <p style={{ fontSize: "10px", color: "var(--nm-text-faint)" }}>
              {L("Details from ePoS, saved", "ePoS से विवरण, सेव किया", "ePoS se details, save kiya")}: {new Date(details.fetched_at).toLocaleString()}
              {" · "}<button onClick={() => setAskCaptcha(true)} style={{ background: "none", border: "none", color: "var(--nm-green)", textDecoration: "underline", fontSize: "10px", cursor: "pointer", padding: 0 }}>{L("Load again", "फिर से लोड करें", "Phir se load karein")}</button>
            </p>
          </>
        ) : !askCaptcha && (
          <button onClick={() => setAskCaptcha(true)} className="nm-btn-primary" style={{ padding: "11px", fontSize: "13px" }}>
            {L("Load full details (members, mobile, ration left)", "पूरा विवरण लोड करें (सदस्य, मोबाइल, बाकी राशन)", "Poori details load karein (sadasya, mobile, baaki ration)")}
          </button>
        )}
        {askCaptcha && (
          <CaptchaBox fps={fps} submitLabel={L("Load", "लोड", "Load")} onSubmit={async (answer, salt) => {
            const d = await fetchRcDetails(fps, rc, month, year, answer, salt)
            setDetails(d)
            setAskCaptcha(false)
            setPhone(await getPhone(fps, rc))
            onChanged?.()
          }} />
        )}
      </div>
    </Sheet>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <p style={{ fontSize: "10px", fontWeight: 700, color: "var(--nm-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{title}</p>
      {children}
    </div>
  )
}

function Row3({ a, b, c, warn }: { a: string; b: string; c: string; warn?: boolean }) {
  return (
    <>
      <span style={{ color: "var(--nm-text)" }}>{a}</span>
      <span style={{ textAlign: "right", color: "var(--nm-text-muted)" }}>{b}</span>
      <span style={{ textAlign: "right", fontWeight: 700, color: warn ? "#c05621" : "var(--nm-green)" }}>{c}</span>
    </>
  )
}
