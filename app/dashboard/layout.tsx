import { Suspense } from "react"

// useSearchParams() needs a Suspense boundary in a static export.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>
}
