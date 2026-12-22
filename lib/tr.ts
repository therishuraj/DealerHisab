"use client"
import { useLang } from "./LanguageContext"

/** Inline text in the two app languages: L("English", "हिंदी"). */
export function useL() {
  const { lang } = useLang()
  return (en: string, hi: string) => (lang === "hi" ? hi : en)
}
