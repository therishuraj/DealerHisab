"use client"
// The dealer's own RC list (Excel or CSV): own cards and regular visitors, by
// the new card numbers. It is read and kept on the phone, and joins the cards
// of the last months in the Baaki count.
import { useCallback, useRef, useState } from "react"
import { addToRcList, removeRcList, saveRcList } from "@/lib/api"
import { log } from "@/lib/log"
import { RcFileError, readRcFile, type BadReason, type RcFile, type RcFileProblem } from "@/lib/rcfile"
import { useL } from "@/lib/tr"
import type { MasterStatus, PendingItem } from "@/lib/types"
import { shortDate } from "./CardList"
import Icon from "./Icon"
import Sheet from "./Sheet"

const MAX_BAD = 5

export interface UploadResult { file: RcFile; total: number }

export default function RcListUpload({ fps, status, needed, notListed, done, onDone, onChanged }: {
  fps: string; status: MasterStatus | null; notListed: PendingItem[]
  needed: boolean   // there is no Baaki without a list: ask for it in full
  done: UploadResult | null; onDone: (r: UploadResult | null) => void   // kept by the list, which is redrawn after an upload
  onChanged: () => void
}) {
  const L = useL()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [asking, setAsking] = useState<RcFile | null>(null)   // a list is already saved: add or replace?

  const closeAsk = useCallback(() => setAsking(null), [])

  const problem: Record<RcFileProblem, string> = {
    big: L("The file is larger than 5 MB.", "फ़ाइल 5 MB से बड़ी है।"),
    xls: L("This is an old Excel file (.xls). Open it in Excel, save it as .xlsx or CSV, and upload that.",
           "यह पुरानी Excel फ़ाइल (.xls) है। इसे Excel में खोलकर .xlsx या CSV में सेव करें, फिर अपलोड करें।"),
    unreadable: L("This file could not be opened. Upload an Excel (.xlsx) or CSV file without a password.",
                  "यह फ़ाइल नहीं खुली। बिना पासवर्ड वाली Excel (.xlsx) या CSV फ़ाइल अपलोड करें।"),
    none: L("No 12-digit RC numbers found in this file.", "इस फ़ाइल में 12 अंकों वाला कोई RC नंबर नहीं मिला।"),
    old: L("This file has the old card numbers. Upload the new 12-digit RC numbers.",
           "इस फ़ाइल में पुराने कार्ड नंबर हैं। नए 12 अंकों वाले RC नंबर अपलोड करें।"),
    short: L("Excel has shortened the numbers (like 1.23E+11), so they can't be read. Format the column as Number or Text, or upload the .xlsx file itself.",
             "Excel ने नंबर छोटे कर दिए हैं (जैसे 1.23E+11), इसलिए वे पढ़े नहीं जा सकते। कॉलम को Number या Text बनाएं, या .xlsx फ़ाइल ही अपलोड करें।"),
  }
  const reason: Record<BadReason, string> = {
    old: L("old number", "पुराना नंबर"),
    short: L("shortened by Excel", "Excel ने छोटा कर दिया"),
    digits: L("not 12 digits", "12 अंक नहीं"),
  }

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setError("")
    try {
      await job()
    } catch (e) {
      log.warn("rclist", "RC list not saved", e)
      setError(e instanceof RcFileError ? problem[e.problem] : L("Something went wrong. Please try again.", "कुछ गड़बड़ हुई। फिर कोशिश करें।"))
    } finally { setBusy(false) }
  }

  const save = (file: RcFile, mode: "add" | "replace") => run(async () => {
    setAsking(null)
    const res = await saveRcList(fps, file, mode)
    onDone({ file, total: res.total })
    onChanged()
  })

  function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0]
    if (!picked) return
    onDone(null)
    void run(async () => {
      const file = await readRcFile(picked)
      if (status?.has_master) setAsking(file)
      else await save(file, "add")
    }).finally(() => { if (input.current) input.current.value = "" })
  }

  function remove() {
    if (!confirm(L("Remove the uploaded RC list from this phone?", "अपलोड की गई RC सूची इस फ़ोन से हटाएं?"))) return
    onDone(null)
    void run(async () => { await removeRcList(fps); onChanged() })
  }

  const small: React.CSSProperties = { fontSize: "14px", color: "var(--nm-text-muted)", lineHeight: 1.5 }
  const btn: React.CSSProperties = { padding: "10px", fontSize: "16px" }
  const has = !!status?.has_master

  return (
    <div className={has || needed ? "nm-flat" : undefined} style={{ padding: has || needed ? "12px 14px" : 0, display: "flex", flexDirection: "column", gap: "10px" }}>
      {/* No file-type filter: Android greys out many CSV files because of a wrong type. */}
      <input ref={input} type="file" aria-label={L("RC list file", "RC सूची फ़ाइल")} style={{ display: "none" }} onChange={choose} />
      {has ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          <div style={{ gridColumn: "1 / -1" }}>
            <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--nm-text)", lineHeight: 1.35 }}>
              <Icon name="file" size={18} /> {L("RC list", "RC सूची")}: {status?.total}
            </p>
            <p style={small}>{shortDate(status?.uploaded_at ?? "")} · {L("only on this phone", "सिर्फ इस फ़ोन में")}</p>
          </div>
          <button onClick={() => input.current?.click()} disabled={busy} className="nm-btn-secondary" style={btn}>
            {busy ? L("Reading…", "पढ़ रहे हैं…") : L("New file", "नई फ़ाइल")}
          </button>
          <button onClick={remove} disabled={busy} className="nm-btn-secondary" style={{ ...btn, color: "var(--nm-red)" }}>
            {L("Remove", "हटाएं")}
          </button>
        </div>
      ) : (
        <>
          <button onClick={() => input.current?.click()} disabled={busy} className={needed ? "nm-btn-primary" : "nm-btn-secondary"}
            style={{ ...btn, padding: "12px 6px" }}>
            <Icon name="upload" /> {busy ? L("Reading…", "पढ़ रहे हैं…") : L("Upload RC list (Excel/CSV)", "RC सूची अपलोड करें (Excel/CSV)")}
          </button>
          {needed && (
            <p style={small}>
              {L("One new 12-digit RC number per row: your own cards and your regular customers from other shops. The list stays on this phone.",
                 "हर लाइन में एक नया 12 अंकों वाला RC नंबर: आपके अपने कार्ड और दूसरी दुकान के नियमित ग्राहक। सूची सिर्फ इस फ़ोन में रहेगी।")}
            </p>
          )}
        </>
      )}

      {error && <p role="alert" style={{ ...small, color: "var(--nm-red)" }}><Icon name="cross" size={17} /> {error}</p>}

      {done && (
        <div style={small} role="status">
          <p>
            <Icon name="check" size={17} color="var(--nm-mila-fg)" /> {done.file.rows.length} {L("RC numbers read", "RC नंबर पढ़े")}
            {done.file.duplicates > 0 && ` · ${done.file.duplicates} ${L("repeated, counted once", "दोहराए गए, एक बार गिने")}`}
            {` · ${L("list now has", "सूची में अब")} ${done.total}`}
          </p>
          {done.file.bad.length > 0 && <BadRows bad={done.file.bad} reason={reason} />}
        </div>
      )}

      {has && notListed.length > 0 && (
        <div style={{ borderTop: "1px solid var(--nm-line)", paddingTop: "10px", display: "flex", alignItems: "center", gap: "10px" }}>
          <p style={{ ...small, flex: 1 }}>
            {L(`${notListed.length} cards collected from you this month but are not in your list.`,
               `${notListed.length} कार्ड इस महीने आपसे राशन ले गए, पर आपकी सूची में नहीं हैं।`)}
          </p>
          <button disabled={busy} className="nm-btn-secondary" style={{ padding: "7px 10px", fontSize: "14px", flexShrink: 0 }}
            onClick={() => { onDone(null); void run(async () => { await addToRcList(fps, notListed); onChanged() }) }}>
            {L("Add to list", "सूची में जोड़ें")}
          </button>
        </div>
      )}

      {asking && (
        <Sheet title={L("Save this RC list", "यह RC सूची सेव करें")} onClose={closeAsk}>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <p style={{ ...small, fontSize: "16px" }}>
              {L(`The file has ${asking.rows.length} RC numbers. Your saved list has ${status?.total}.`,
                 `फ़ाइल में ${asking.rows.length} RC नंबर हैं। आपकी सेव सूची में ${status?.total} हैं।`)}
            </p>
            {asking.bad.length > 0 && <div style={small}><BadRows bad={asking.bad} reason={reason} /></div>}
            <button className="nm-btn-primary" style={btn} disabled={busy} onClick={() => save(asking, "add")}>
              {L("Add to my list", "मेरी सूची में जोड़ें")}
            </button>
            <button className="nm-btn-secondary" style={btn} disabled={busy} onClick={() => save(asking, "replace")}>
              {L("Replace my list with this file", "पुरानी सूची हटाकर यह रखें")}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

function BadRows({ bad, reason }: { bad: RcFile["bad"]; reason: Record<BadReason, string> }) {
  const L = useL()
  return (
    <div style={{ marginTop: "4px" }}>
      <p><Icon name="warn" size={17} /> {L(`${bad.length} rows left out:`, `${bad.length} लाइनें छोड़ी गईं:`)}</p>
      {bad.slice(0, MAX_BAD).map(b => (
        <p key={b.row} style={{ paddingLeft: "18px" }}>{L("Row", "लाइन")} {b.row}: {b.value} ({reason[b.why]})</p>
      ))}
      {bad.some(b => b.why === "short") && (
        <p style={{ marginTop: "4px", fontWeight: 600 }}>
          {L("Excel shortens long numbers when it saves a CSV. Upload the Excel (.xlsx) file itself instead.",
             "CSV में सेव करते समय Excel लंबे नंबर छोटे कर देता है। इसलिए Excel (.xlsx) फ़ाइल ही अपलोड करें।")}
        </p>
      )}
      {bad.length > MAX_BAD && <p style={{ paddingLeft: "18px" }}>{L(`and ${bad.length - MAX_BAD} more`, `और ${bad.length - MAX_BAD}`)}</p>}
    </div>
  )
}
