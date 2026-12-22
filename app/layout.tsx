import type { Metadata } from "next"
import "./globals.css"
import { LanguageProvider } from "@/lib/LanguageContext"
import { DarkModeProvider } from "@/lib/DarkModeContext"
import { Suspense } from "react"
import DemoBanner from "@/components/DemoBanner"
import FirstRunNotice from "@/components/FirstRunNotice"
import NativeShell from "@/components/NativeShell"

export const metadata: Metadata = {
  title: "DealerHisab — FPS Dealers Ka Apna Hisab",
  description: "Bihar PDS ration distribution accounts for FPS dealers",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body className="nm-surface min-h-screen">
        <Suspense fallback={null}><DemoBanner /></Suspense>
        <Suspense fallback={null}><NativeShell /></Suspense>
        <DarkModeProvider>
          <LanguageProvider>{children}<FirstRunNotice /></LanguageProvider>
        </DarkModeProvider>
      </body>
    </html>
  )
}
