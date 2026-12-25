"use client"
// ePoS gave all cards new numbers (December 2026), so older lists can't be matched with this month.
import { useL } from "@/lib/tr"
import type { BaakiBase } from "@/lib/types"

export default function OldNumbers({ base }: { base: BaakiBase }) {
  const L = useL()
  return (
    <div className="nm-flat" style={{ padding: "14px", fontSize: "12px", color: "var(--nm-text-muted)", lineHeight: 1.6 }}>
      ⚠ {base === "registered"
        ? L("ePoS has changed the ration card numbers. Your uploaded list has the old numbers, so it can't be matched with this month's cards.",
            "ePoS ने राशन कार्ड नंबर बदल दिए हैं। आपकी अपलोड की गई सूची में पुराने नंबर हैं, इसलिए इस महीने के कार्ड से मिलान नहीं हो सकता।")
        : L("ePoS has changed the ration card numbers. Earlier months have the old numbers, so they can't be matched with this month's cards.",
            "ePoS ने राशन कार्ड नंबर बदल दिए हैं। पिछले महीनों में पुराने नंबर हैं, इसलिए इस महीने के कार्ड से मिलान नहीं हो सकता।")}{" "}
      {L("To see Baaki this month, upload your list of new RC numbers (Excel or CSV) on the Baaki screen.",
         "इस महीने का बाकी देखने के लिए बाकी स्क्रीन पर नए RC नंबर की सूची (Excel या CSV) अपलोड करें।")}
    </div>
  )
}
