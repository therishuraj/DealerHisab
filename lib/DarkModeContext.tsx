"use client"
import { createContext, useContext, useEffect, useState } from "react"

type DarkModeContextType = {
  isDark: boolean
  toggleDark: () => void
}

const DarkModeContext = createContext<DarkModeContextType>({ isDark: false, toggleDark: () => {} })

export function DarkModeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem("dealerhisab_dark")
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    const initial = saved !== null ? saved === "1" : prefersDark
    setIsDark(initial)
    document.documentElement.classList.toggle("dark", initial)
  }, [])

  function toggleDark() {
    setIsDark(prev => {
      const next = !prev
      document.documentElement.classList.toggle("dark", next)
      localStorage.setItem("dealerhisab_dark", next ? "1" : "0")
      return next
    })
  }

  return (
    <DarkModeContext.Provider value={{ isDark, toggleDark }}>
      {children}
    </DarkModeContext.Provider>
  )
}

export function useDark() {
  return useContext(DarkModeContext)
}
