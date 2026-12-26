"use client"
// Back navigation: the phone's back button and the in-app ← go to the previous
// screen; an open popup closes first.

type Handler = () => void
const overlays: Handler[] = []

/** A popup registers itself so the phone's back button closes it. Returns the unregister function. */
export function pushBackHandler(h: Handler): () => void {
  overlays.push(h)
  return () => {
    const i = overlays.lastIndexOf(h)
    if (i >= 0) overlays.splice(i, 1)
  }
}

/** Close the top popup, if any. True if one was closed. */
export function closeTopOverlay(): boolean {
  const h = overlays.pop()
  if (!h) return false
  h()
  return true
}

/** Go back one screen; if the app was opened straight onto this screen, go to `fallback`. */
export function goBack(router: { back: () => void; push: (u: string) => void }, fallback: string) {
  // history.length also counts screens ahead of this one; newer phones can say it exactly.
  const nav = (window as { navigation?: { canGoBack: boolean } }).navigation
  if (nav ? nav.canGoBack : window.history.length > 1) router.back()
  else router.push(fallback)
}
