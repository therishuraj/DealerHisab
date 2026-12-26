// Draws the app icon, splash icon and Play Store pictures. Run after `npm run build`: npm run images
// The icon is a plain account book with a tick: no emblem, flag or government look.
import { mkdir } from "node:fs/promises"
import { chromium } from "playwright"
import { serveOut } from "../e2e/serve.mjs"

const RES = "android/app/src/main/res"
const STORE = "docs/store"
const GREEN = "#2f5940"

// Drawn on a 108×108 grid; everything important is inside the middle 66 (Android's safe area).
const book = `
  <rect x="33" y="29" width="42" height="50" rx="5" fill="#ffffff"/>
  <path d="M38 29h-1a4 4 0 0 0-4 4v42a4 4 0 0 0 4 4h4V29z" fill="#a9cdb6"/>
  <path d="M47 41h21M47 49h21M47 57h11" stroke="${GREEN}" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="70" cy="70" r="12" fill="#e8942a" stroke="${GREEN}" stroke-width="3"/>
  <path d="M64.5 70.5l4 4 7.5-8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`
const svg = (size, inner, view = "0 0 108 108") => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}">${inner}</svg>`
const CROP = "18 18 72 72"
const square = s => svg(s, `<rect x="18" y="18" width="72" height="72" rx="14" fill="${GREEN}"/>${book}`, CROP)
const round = s => svg(s, `<circle cx="54" cy="54" r="36" fill="${GREEN}"/>${book}`, CROP)
const full = s => svg(s, `<rect x="18" y="18" width="72" height="72" fill="${GREEN}"/>${book}`, CROP)

const browser = await chromium.launch()
const { base, server } = await serveOut()
try {
  const draw = async (html, w, h, path) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } })
    await page.setContent(`<style>*{margin:0}svg{display:block}</style>${html}`)
    await page.screenshot({ path, omitBackground: true })
    await page.close()
  }
  await mkdir(STORE, { recursive: true })
  await mkdir(`${RES}/drawable-nodpi`, { recursive: true })
  for (const [dpi, k] of [["mdpi", 1], ["hdpi", 1.5], ["xhdpi", 2], ["xxhdpi", 3], ["xxxhdpi", 4]]) {
    await draw(square(48 * k), 48 * k, 48 * k, `${RES}/mipmap-${dpi}/ic_launcher.png`)
    await draw(round(48 * k), 48 * k, 48 * k, `${RES}/mipmap-${dpi}/ic_launcher_round.png`)
    await draw(svg(108 * k, book), 108 * k, 108 * k, `${RES}/mipmap-${dpi}/ic_launcher_foreground.png`)
  }
  await draw(svg(864, book), 864, 864, `${RES}/drawable-nodpi/splash_icon.png`)
  await draw(full(512), 512, 512, `${STORE}/icon-512.png`)
  await draw(`<div style="width:1024px;height:500px;background:linear-gradient(135deg,#2f5940,#4a7c59);display:flex;align-items:center;font-family:'Segoe UI','Nirmala UI',sans-serif;color:#fff">
    <div style="margin:0 10px 0 40px">${svg(360, book, "24 22 60 64")}</div>
    <div><div style="font-size:76px;font-weight:800">DealerHisab</div>
    <div style="font-size:34px;margin-top:6px">राशन डीलर का अपना हिसाब</div>
    <div style="font-size:22px;margin-top:22px;opacity:.85">Private app · Not a government app</div></div></div>`, 1024, 500, `${STORE}/feature-1024x500.png`)

  // Phone screenshots, 1080×1920, with the made-up DEMO shop
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 })
  await ctx.addInitScript(() => { localStorage.setItem("dealerhisab_notice_seen", "1"); sessionStorage.setItem("dealerhisab_started", "1") })
  const page = await ctx.newPage()
  const shot = async (n, url, ready, open) => {
    await page.goto(base + url)
    await page.getByText(ready).first().waitFor({ timeout: 60_000 })
    await open?.()
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${STORE}/screenshot-${n}.png` })
  }
  await shot("1-dashboard", "/dashboard/?fps=DEMO", "DEMO DEALER")
  await shot("2-baaki", "/dashboard/?fps=DEMO", /^⏳/, async () => {
    await page.getByRole("button", { name: /^⏳/ }).click()
    await page.locator(".nm-listbox").evaluate(e => e.scrollIntoView())
  })
  await shot("3-stock", "/dashboard/stock/?fps=DEMO", "DEMO DEALER")
  await shot("4-settings", "/settings/?fps=DEMO", "DEMO DEALER")
} finally { await browser.close(); server.close() }
console.log("images written")
