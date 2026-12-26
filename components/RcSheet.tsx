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
import Icon, { Grain } from "./Icon"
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

  const authName = (a: string) => a === "F" ? L("Finger", "अंगूठा") : a === "I" ? L("Iris", "आँख (आईरिस)") : a || "—"
  const headName = details?.members[0]?.name || (name && name !== "—" ? name : "")
  const left = details?.entitlement.filter(e => e.left > 0) ?? []

  return (
    <Sheet onClose={onClose} title={
      <span>
        <span style={{ fontFamily: "monospace" }}>{rc}</span>
        {(scheme || details?.scheme) && <span className={(scheme || details?.scheme) === "AAY" ? "nm-badge-orange" : "nm-badge-green"} style={{ marginLeft: "8px" }}>{scheme || details?.scheme}</span>}
        {headName && <span style={{ display: "block", fontSize: "14px", fontWeight: 600, color: "var(--nm-text-muted)" }}>{headName}</span>}
      </span>
    }>
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {/* Phone */}
        <div className="nm-flat" style={{ padding: "10px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ flex: 1, fontSize: "16px", color: "var(--nm-text)" }}>
            <Icon name="mobile" /> {phone ? <b style={{ fontFamily: "monospace" }}>{phone}</b> : <span style={{ color: "var(--nm-text-faint)" }}>{L("No number saved", "कोई नंबर नहीं")}</span>}
          </span>
          {phone && <ContactIcons phone={phone} rc={rc} name={headName} month={month} year={year} shop={shop} onAdd={() => setEditPhone(true)} />}
          <button onClick={() => setEditPhone(v => !v)} className="nm-btn-secondary" style={{ padding: "0 12px", fontSize: "16px" }}>
            {phone ? L("Change", "बदलें") : `+ ${L("Number", "नंबर")}`}
          </button>
        </div>
        {editPhone && (
          <PhoneEditor fps={fps} rc={rc} current={phone} name={headName}
            onDone={p => { setPhone(p); setEditPhone(false); onChanged?.() }} />
        )}

        {/* Took ration at another shop? */}
        {looked && !row && (
          el ? (
            <div className="nm-flat" style={{ padding: "10px 12px", fontSize: "14px", color: "var(--nm-text)", display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ flex: 1 }}>
                <Icon name="shop" size={18} /> <b>{L("Taken at another shop", "दूसरी दुकान से लिया")}</b>
                {el.other_fps && <> · FPS <span style={{ fontFamily: "monospace" }}>{el.other_fps}</span></>}
                {el.date && <> · {shortDate(el.date)}</>}
                {(el.wheat > 0 || el.rice > 0) && <> · <Grain wheat={el.wheat} rice={el.rice} /></>}
                <span style={{ display: "block", fontSize: "14px", color: "var(--nm-text-faint)" }}>
                  {el.source === "details" ? L("From card details on ePoS", "ePoS कार्ड विवरण से")
                    : el.source === "scan" ? L("Found in a nearby shop's ePoS list", "पास की दुकान की ePoS सूची में मिला")
                    : L("Marked by you", "आपने चुना")}
                </span>
              </span>
              {el.source === "manual" && (
                <button className="nm-btn-secondary" style={{ padding: "0 12px", fontSize: "16px" }}
                  onClick={async () => { await unmarkElsewhere(fps, rc, month, year); setEl(undefined); onChanged?.() }}>
                  {L("Undo", "वापस")}
                </button>
              )}
            </div>
          ) : (
            <>
              {item?.manual_conflict && (
                <p className="nm-stale" style={{ borderRadius: "11px" }}>
                  <Icon name="warn" /> {L("You marked this card as taken at another shop, but ePoS card details show nothing taken yet.", "आपने इसे दूसरी दुकान से लिया चुना था, पर ePoS विवरण में अभी तक कुछ नहीं लिया।")}
                </p>
              )}
              <button className="nm-btn-secondary" style={{ padding: "10px", fontSize: "16px" }}
                onClick={async () => {
                  if (!confirm(L(`Move RC ${rc} to "Taken at another shop"?`, `RC ${rc} को "दूसरी दुकान से लिया" में डालें?`))) return
                  await markElsewhere(fps, rc, month, year)
                  setEl({ other_fps: "", date: "", wheat: 0, rice: 0, source: "manual" })
                  onChanged?.()
                }}>
                <Icon name="shop" /> {L("Taken at another shop", "दूसरी दुकान से लिया")}
              </button>
            </>
          )
        )}

        {/* This month's visits */}
        <Section title={`${mName(month, lang)} ${year} — ${row ? `${row.txns.length} ${L(row.txns.length === 1 ? "visit" : "visits", "बार आए")}` : L("not at your shop yet", "आपके यहां नहीं आए")}`}>
          {row ? (
            <>
              {row.txns.map((t, i) => (
                <div key={t.txn_id || i} className="nm-flat" style={{ padding: "9px 11px", fontSize: "14px", display: "grid", gridTemplateColumns: "1fr auto", rowGap: "3px", columnGap: "8px" }}>
                  <b style={{ color: "var(--nm-text)" }}>{shortDate(t.date)} {t.time && `· ${t.time}`}</b>
                  <span style={{ textAlign: "right", color: "var(--nm-text)" }}><Grain wheat={t.wheat} rice={t.rice} /></span>
                  <span style={{ color: "var(--nm-text-muted)" }}>{L("Receipt", "रसीद")}: {t.receipt_id || "—"}</span>
                  <span style={{ textAlign: "right", color: "var(--nm-text-muted)" }}>{authName(t.auth)}</span>
                  {t.linked_fps && t.linked_fps !== fps && (
                    <span style={{ gridColumn: "1 / -1", color: "var(--nm-text-faint)" }}>
                      {t.linked_fps.toLowerCase() === "self" ? L("Own shop card", "अपनी दुकान का कार्ड") : `${L("Card's shop (ePoS)", "कार्ड की दुकान (ePoS)")}: ${t.linked_fps}`}
                    </span>
                  )}
                </div>
              ))}
              {row.txns.length > 1 && (
                <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--nm-text)" }}>
                  {L("Total", "कुल")}: <Grain wheat={row.wheat} rice={row.rice} />
                </p>
              )}
            </>
          ) : (
            <p style={{ fontSize: "14px", color: "var(--nm-text-muted)" }}>{L("No ration taken from your shop this month.", "इस महीने आपकी दुकान से राशन नहीं लिया।")}</p>
          )}
        </Section>

        {/* Full details from ePoS */}
        {details ? (
          <>
            <Section title={L("Ration this month", "इस महीने का राशन")}>
              {left.length > 0 && <span className="nm-badge-orange" style={{ alignSelf: "flex-start" }}><Icon name="warn" size={16} /> {L("Partly collected — ration still left", "अधूरा — राशन बाकी है")}</span>}
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: "4px 12px", fontSize: "14px" }}>
                <b>{L("Item", "सामान")}</b><b style={{ textAlign: "right" }}>{L("Entitled", "हक़")}</b><b style={{ textAlign: "right" }}>{L("Left", "बाकी")}</b>
                {details.entitlement.map(e => (
                  <Row3 key={e.item} a={e.item} b={`${e.allocated} ${e.unit}`} c={`${e.left} ${e.unit}`} warn={e.left > 0} />
                ))}
              </div>
            </Section>

            <Section title={`${L("Members", "सदस्य")} (${details.members.length})`}>
              {details.members.map((m, i) => (
                <div key={i} className="nm-flat" style={{ padding: "8px 11px", fontSize: "14px", display: "flex", flexWrap: "wrap", gap: "4px 10px", alignItems: "center" }}>
                  <b style={{ color: "var(--nm-text)" }}>{m.name || "—"}</b>
                  <span style={{ color: "var(--nm-text-muted)" }}>{[m.age && `${m.age} ${L("yrs", "वर्ष")}`, m.gender].filter(Boolean).join(" · ")}</span>
                  {m.mobile && <span style={{ fontFamily: "monospace", color: "var(--nm-text-muted)" }}><Icon name="mobile" size={16} /> {m.mobile}</span>}
                  <span className={m.seeded ? "nm-badge-green" : "nm-badge-orange"}>{m.seeded ? <>Aadhaar <Icon name="tick" size={15} width={2.6} /></> : L("Aadhaar not seeded", "आधार नहीं जुड़ा")}</span>
                  {m.ekyc && <span className="nm-badge-green">eKYC <Icon name="tick" size={15} width={2.6} /></span>}
                  {!m.active && <span className="nm-badge-orange">{L("Inactive", "निष्क्रिय")}</span>}
                </div>
              ))}
            </Section>

            {details.auths.length > 0 && (
              <Section title={L("Authentication attempts", "प्रमाणीकरण")}>
                {details.auths.map((a, i) => (
                  <div key={i} style={{ fontSize: "14px", color: "var(--nm-text-muted)" }}>
                    <Icon name={a.ok ? "check" : "cross"} size={17} color={a.ok ? "var(--nm-mila-fg)" : "var(--nm-red)"} /> {a.date} · {a.type} · {a.member}{a.message ? ` · ${a.message}` : ""}
                  </div>
                ))}
              </Section>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "14px", color: "var(--nm-text-faint)" }}>
              <p style={{ flex: 1 }}>{L("Details from ePoS, saved", "ePoS से विवरण, सेव किया")}: {new Date(details.fetched_at).toLocaleString()}</p>
              <button onClick={() => setAskCaptcha(true)} className="nm-link">{L("Load again", "फिर से लोड करें")}</button>
            </div>
          </>
        ) : !askCaptcha && (
          <button onClick={() => setAskCaptcha(true)} className="nm-btn-primary" style={{ padding: "11px", fontSize: "16px" }}>
            {L("Load full details (members, mobile, ration left)", "पूरा विवरण लोड करें (सदस्य, मोबाइल, बाकी राशन)")}
          </button>
        )}
        {askCaptcha && (
          <CaptchaBox fps={fps} submitLabel={L("Load", "लोड")} onSubmit={async (answer, salt) => {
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
      <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)" }}>{title}</p>
      {children}
    </div>
  )
}

function Row3({ a, b, c, warn }: { a: string; b: string; c: string; warn?: boolean }) {
  return (
    <>
      <span style={{ color: "var(--nm-text)" }}>{a}</span>
      <span style={{ textAlign: "right", color: "var(--nm-text-muted)" }}>{b}</span>
      <span style={{ textAlign: "right", fontWeight: 700, color: warn ? "var(--nm-badge-orange-fg)" : "var(--nm-mila-fg)" }}>{c}</span>
    </>
  )
}
