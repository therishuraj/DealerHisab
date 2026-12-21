// One-person call and WhatsApp links. Each opens the phone's own dialer or
// WhatsApp for a single person; the dealer presses send/call themselves.
import { mName, type Lang } from "./i18n"

export const telUrl = (phone: string) => `tel:+91${phone}`

export function waUrl(phone: string, text: string) {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`
}

export function baakiMessage(lang: Lang, o: { name?: string; rc: string; month: number; year: number; shop: string }) {
  const who = o.name && o.name !== "—" ? o.name : ""
  const m = `${mName(o.month, lang)} ${o.year}`
  if (lang === "hi") return `नमस्ते${who ? " " + who : ""} जी, आपके राशन कार्ड ${o.rc} का ${m} का राशन अभी बाकी है। कृपया दुकान पर आकर ले लें। — ${o.shop}`
  if (lang === "en") return `Hello${who ? " " + who : ""}, the ${m} ration for your card ${o.rc} is still pending. Please come to the shop to collect it. — ${o.shop}`
  return `Namaste${who ? " " + who : ""} ji, aapke ration card ${o.rc} ka ${m} ka ration abhi baaki hai. Kripya dukaan par aakar le lein. — ${o.shop}`
}
