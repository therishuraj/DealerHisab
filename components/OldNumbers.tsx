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
            "ePoS ने राशन कार्ड नंबर बदल दिए हैं। आपकी अपलोड की गई सूची में पुराने नंबर हैं, इसलिए इस महीने के कार्ड से मिलान नहीं हो सकता।",
            "ePoS ne ration card number badal diye hain. Aapki upload ki hui list mein purane number hain, isliye is mahine ke card se milan nahi ho sakta.")
        : L("ePoS has changed the ration card numbers. Earlier months have the old numbers, so they can't be matched with this month's cards.",
            "ePoS ने राशन कार्ड नंबर बदल दिए हैं। पिछले महीनों में पुराने नंबर हैं, इसलिए इस महीने के कार्ड से मिलान नहीं हो सकता।",
            "ePoS ne ration card number badal diye hain. Pichhle mahinon mein purane number hain, isliye is mahine ke card se milan nahi ho sakta.")}{" "}
      {L("For a card-wise Baaki list, upload a CSV with the new numbers on the Baaki screen and choose the registered list in Settings.",
         "कार्ड के हिसाब से बाकी सूची के लिए बाकी स्क्रीन पर नए नंबर वाली CSV अपलोड करें और सेटिंग्स में रजिस्टर्ड सूची चुनें।",
         "Card ke hisaab se Baaki list ke liye Baaki screen par naye number wali CSV upload karein aur Settings mein registered list chunein.")}
    </div>
  )
}
