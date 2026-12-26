"use client"
// ePoS gave all cards new numbers (December 2026), so older lists can't be matched with this month.
import { useL } from "@/lib/tr"
import type { BaakiBase } from "@/lib/types"
import Icon from "./Icon"

export default function OldNumbers({ base }: { base: BaakiBase }) {
  const L = useL()
  return (
    <div className="nm-note">
      <Icon name="warn" size={18} /> {base === "registered"
        ? L("ePoS has changed the ration card numbers. Your uploaded list has the old numbers, so it can't be matched with this month's cards.",
            "ePoS ने राशन कार्ड नंबर बदल दिए हैं। आपकी अपलोड की गई सूची में पुराने नंबर हैं, इसलिए इस महीने के कार्ड से मिलान नहीं हो सकता।")
        : L("ePoS has changed the ration card numbers. Earlier months have the old numbers, so they can't be matched with this month's cards.",
            "ePoS ने राशन कार्ड नंबर बदल दिए हैं। पिछले महीनों में पुराने नंबर हैं, इसलिए इस महीने के कार्ड से मिलान नहीं हो सकता।")}{" "}
      <b>{L("To see the pending cards this month, upload your list of new RC numbers here.",
            "इस महीने का बाकी देखने के लिए नए RC नंबर की सूची यहीं अपलोड करें।")}</b>
    </div>
  )
}
