"use client"
import { useLang } from "./LanguageContext"

/** Inline text in the three app languages: L("English", "हिंदी", "Hinglish"). */
export function useL() {
  const { lang } = useLang()
  return (en: string, hi: string, hl: string) => (lang === "hi" ? hi : lang === "hl" ? hl : en)
}
