// Browser smoke test of the built app (demo mode). Run: npm run build && npm run e2e
import { strToU8, zipSync } from "fflate"
import { chromium } from "playwright"
import { serveOut } from "./serve.mjs"

const { base, server } = await serveOut()
const fail = (m) => { console.error("FAIL:", m); process.exitCode = 1 }
const browser = await chromium.launch()
try {
  const phone = await browser.newContext({ viewport: { width: 400, height: 860 } })
  const page = await phone.newPage()
  const errors = []
  page.on("pageerror", e => errors.push(e.message))

  await page.goto(base + "/")
  // First launch: the "not a government app" notice, shown once
  await page.getByRole("dialog").getByText(/Not affiliated with the Government of Bihar|बिहार सरकार से संबद्ध नहीं/).waitFor()
  await page.getByRole("dialog").getByRole("button", { name: "OK" }).click()
  await page.reload()
  await page.locator("input").waitFor()
  await page.waitForTimeout(500)
  if (await page.getByRole("dialog").count()) fail("the first-launch notice came back")
  await page.fill("input", "122300000001")
  await page.keyboard.press("Enter")
  await page.waitForURL(/dashboard\/\?fps=122300000001/, { timeout: 30_000 })
  await page.getByText("DEMO DEALER").first().waitFor({ timeout: 60_000 })
  await page.getByText(/Demo mode/).first().waitFor()

  // Mila card → popup → full details with the (demo) captcha
  await page.locator("[role=button]").filter({ hasText: /^\d+9\d{3}/ }).first().click()
  await page.getByRole("dialog").waitFor()
  await page.getByRole("dialog").getByRole("button", { name: /full details|पूरा विवरण/i }).click()
  const img = page.getByRole("dialog").locator("img[alt=captcha]")
  await img.waitFor({ timeout: 10_000 })
  const svg = Buffer.from((await img.getAttribute("src")).split(",")[1], "base64").toString()
  await page.getByRole("dialog").getByPlaceholder("Captcha").fill(/>(\w+)<\/text>/.exec(svg)[1])
  await page.getByRole("dialog").getByRole("button", { name: /^(Load|लोड)$/ }).click()
  await page.getByText("DEMO MEMBER 1").first().waitFor({ timeout: 10_000 })
  await page.keyboard.press("Escape")
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()

  // The charts: the last 3 months and this month; a number on every day
  const months = page.locator(".recharts-wrapper").nth(1)
  if (await months.locator(".recharts-line-dot").count() !== 4 || await months.locator(".recharts-label-list text").count() !== 4) fail("the month chart should be a line with 4 points and 4 numbers")
  const days = page.locator(".recharts-wrapper").first()
  if (await days.locator(".recharts-label-list text").count() !== await days.locator(".recharts-bar-rectangle").count()) fail("a day has no number on its bar")

  const dayCard = page.locator(".nm-raised-sm").filter({ has: page.getByRole("heading", { name: /हर दिन कितने कार्ड आए|Cards each day/ }) })
  if (await months.locator(".recharts-cartesian-grid-horizontal line").count() < 4 || await months.locator(".recharts-cartesian-grid-vertical line").count() < 4) fail("the month chart has no lines behind it")
  if (await dayCard.getByText(/^(तारीख|Date)$/).count() !== 1 || await dayCard.getByText(/^(कार्ड|Cards)$/).count() !== 1) fail("the day chart should say once which numbers are cards and which are dates")
  if (await page.getByText("→").count()) fail("an arrow is still on the dashboard")

  // Information about the Mila number is behind its ⓘ, not on the screen
  const twice = page.getByText(/counts once in Received|मिला में एक ही गिना जाता है/)
  if (await twice.count()) fail("the ePoS information should be behind the ⓘ")
  await page.getByRole("button", { name: /इस नंबर की जानकारी|About this number/ }).click()
  await page.getByRole("dialog").getByText(/ePoS/).waitFor({ timeout: 5000 })
  await twice.waitFor()
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()

  // Download: the file has every Mila card
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^(Download|डाउनलोड)$/ }).click()])
  if (!/^mila_122300000001_\d+_\d+\.csv$/.test(csv.suggestedFilename())) fail("wrong CSV name: " + csv.suggestedFilename())

  // Only the cards scroll: the tabs and the search stay where they are
  const list = page.locator(".nm-listscroll")
  const milaTab = page.getByRole("button", { name: /^(Received|मिला) \(\d+\)$/ })
  await milaTab.scrollIntoViewIfNeeded()
  const before = await milaTab.boundingBox()
  await list.evaluate(e => { e.scrollTop = 2000 })
  if (!await list.evaluate(e => e.scrollTop > 1000)) fail("the Mila list does not scroll inside its box")
  if ((await milaTab.boundingBox()).y !== before.y || !await page.getByPlaceholder(/Card number|कार्ड नंबर/).isVisible()) fail("the tabs moved with the list")

  // Opened again: the saved numbers are there at once and then updated, and the list does not go away
  await page.reload()
  await page.getByRole("status").filter({ hasText: /Updated|अपडेट (?!हो)/ }).waitFor({ timeout: 20_000 })
  if (!await list.isVisible()) fail("the Mila list is gone after the update")

  // Baaki is a tab on the same screen; the numbers at the top open their list
  const baakiTab = page.getByRole("button", { name: /^(Pending|बाकी) \(\d+\)$/ })
  await baakiTab.click()
  await page.getByRole("button", { name: /आपसे नहीं लिया|Not from you/ }).waitFor({ timeout: 60_000 })
  await page.getByRole("button", { name: /^(Received \(cards\)|मिला \(कार्ड\))/ }).click()
  if (await milaTab.getAttribute("aria-pressed") !== "true") fail("the Mila number does not open the Mila list")
  await baakiTab.click()

  // The other-shop check must not start by itself, only from the button
  const scanLine = page.getByText(/Checking other shops|ब्लॉक की दूसरी दुकानें|Other shops in the block checked/)
  const scanButton = page.getByRole("button", { name: /दूसरी दुकान से लिया हटाएं|Remove cards taken at other shops/ })
  await scanButton.waitFor()
  await page.waitForTimeout(3000)
  if (await scanLine.count()) fail("the other-shop check started without the button")
  await scanButton.click()
  await page.getByText(/Checking other shops|जाँच रहे हैं/).first().waitFor({ timeout: 10_000 })
  await page.getByText(/Other shops in the block checked|जाँची गईं/).first().waitFor({ timeout: 60_000 })
  await page.getByRole("button", { name: /कहीं नहीं लिया|Taken nowhere/ }).waitFor({ timeout: 10_000 })
  await page.getByRole("button", { name: /दूसरी दुकान से लिया \([1-9]|Taken at other shop \([1-9]/ }).click()
  await page.locator(".nm-listscroll").getByText(/^(दुकान|Shop) …\d{5} · \d+ [A-Z][a-z]{2}$/).first().waitFor({ timeout: 10_000 })
  await page.getByRole("button", { name: /कहीं नहीं लिया|Taken nowhere/ }).click()

  // Upload an RC list: first a CSV (made-up numbers, one repeated, one shortened by Excel) …
  const upload = page.locator("input[type=file]")
  await upload.setInputFiles({ name: "list.csv", mimeType: "text/csv", buffer: Buffer.from("RC Number\n101900000001\n101900000002\n101900000002\n1.019E+11\n") })
  await page.getByText(/2 (RC numbers read|RC नंबर पढ़े)/).waitFor({ timeout: 10_000 })
  await page.getByText(/1\.019E\+11/).waitFor()
  await page.getByText("101900000001", { exact: true }).waitFor({ timeout: 10_000 })
  // … then an Excel file that replaces it
  const sheet = '<worksheet><sheetData><row r="1"><c r="A1"><v>101900000003</v></c></row></sheetData></worksheet>'
  await upload.setInputFiles({ name: "list.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(zipSync({ "xl/worksheets/sheet1.xml": strToU8(sheet) })) })
  await page.getByRole("dialog").getByRole("button", { name: /Replace my list|पुरानी सूची हटाकर/ }).click()
  await page.getByText("101900000003", { exact: true }).waitFor({ timeout: 10_000 })
  if (await page.getByText("101900000001", { exact: true }).count()) fail("replacing the RC list kept an old card")
  page.once("dialog", d => d.accept())
  await page.getByRole("button", { name: /^(Remove|हटाएं)$/ }).click()
  await page.getByText(/Upload RC list|RC सूची अपलोड करें/).waitFor({ timeout: 10_000 })
  await page.getByText("101900000003", { exact: true }).waitFor({ state: "detached", timeout: 10_000 })

  await page.goto(base + "/settings/?fps=122300000001")
  await page.getByText(/Only on this phone|सिर्फ इस फ़ोन पर/).first().waitFor()
  await page.getByText("DEMO DEALER").first().waitFor()
  await page.getByText(/(Different cards in the last 3 months|पिछले 3 महीने के अलग-अलग कार्ड) \(/).waitFor({ timeout: 10_000 })
  await page.getByText(/Unique cards of the last 6 months|पिछले 6 महीने के अलग-अलग कार्ड/).click()
  await page.getByText(/(Different cards in the last 6 months|पिछले 6 महीने के अलग-अलग कार्ड) \(/).waitFor({ timeout: 10_000 })

  // Typing DEMO opens the made-up shop
  await page.goto(base + "/")
  await page.fill("input", "")
  await page.locator("input").pressSequentially("demo")
  await page.keyboard.press("Enter")
  await page.waitForURL(/dashboard\/\?fps=DEMO/, { timeout: 30_000 })
  await page.getByText("DEMO DEALER").first().waitFor({ timeout: 60_000 })
  await page.getByText(/made-up shop/).waitFor()

  // Closed on Settings and opened again: the dashboard of the last shop, not Settings
  await page.goto(base + "/settings/?fps=122300000001")
  await page.getByText("DEMO DEALER").first().waitFor()
  const again = await phone.newPage()
  await again.goto(base + "/")
  await again.waitForURL(/dashboard\/\?fps=122300000001$/, { timeout: 10_000 })

  if (errors.length) fail("page errors: " + errors.join("; "))
  else console.log("smoke test passed")
} catch (e) {
  fail(e.message)
} finally {
  await browser.close()
  server.close()
}
