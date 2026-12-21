"use client"
import { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { Lang, TRANSLATIONS } from "./i18n"

type I18nCtx = {
  lang: Lang
  t: ReturnType<typeof TRANSLATIONS["en"]["appName"] extends string ? () => typeof TRANSLATIONS["en"] : never>
  setLang: (l: Lang) => void
}

// Use a simpler type
interface LangCtx {
  lang: Lang
  t: typeof TRANSLATIONS["en"]
  setLang: (l: Lang) => void
}

const LanguageContext = createContext<LangCtx>({
  lang: "hl",
  t: TRANSLATIONS["hl"],
  setLang: () => {},
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("hl")

  useEffect(() => {
    const saved = localStorage.getItem("dealerhisab_lang") as Lang | null
    if (saved && (saved === "en" || saved === "hi" || saved === "hl")) {
      setLangState(saved)
    }
  }, [])

  function setLang(l: Lang) {
    setLangState(l)
    localStorage.setItem("dealerhisab_lang", l)
  }

  return (
    <LanguageContext.Provider value={{ lang, t: TRANSLATIONS[lang], setLang }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLang() {
  return useContext(LanguageContext)
}
