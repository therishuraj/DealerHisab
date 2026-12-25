// Browser smoke test of the built app (demo mode). Run: npm run build && npm run e2e
import { strToU8, zipSync } from "fflate"
import { chromium } from "playwright"
import { serveOut } from "./serve.mjs"

const { base, server } = await serveOut()
const fail = (m) => { console.error("FAIL:", m); process.exitCode = 1 }
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 860 } })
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

  await page.goto(base + "/dashboard/pending/?fps=122300000001")
  await page.getByText(/बिल्कुल नहीं आए|Did not come/).first().waitFor({ timeout: 60_000 })

  // The other-shop check must not start by itself, only from the button
  const scanLine = page.getByText(/Checking other shops|ब्लॉक की दूसरी दुकानें|Other shops in the block checked/)
  const scanButton = page.getByRole("button", { name: /दूसरी दुकान चेक करें|Check other shops/ })
  await scanButton.waitFor()
  await page.waitForTimeout(3000)
  if (await scanLine.count()) fail("the other-shop check started without the button")
  await scanButton.click()
  await page.getByText(/Checking other shops|जाँच रहे हैं/).first().waitFor({ timeout: 10_000 })
  await page.getByText(/Other shops in the block checked|जाँची गईं/).first().waitFor({ timeout: 60_000 })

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

  // Typing DEMO opens the made-up shop
  await page.goto(base + "/")
  await page.fill("input", "")
  await page.locator("input").pressSequentially("demo")
  await page.keyboard.press("Enter")
  await page.waitForURL(/dashboard\/\?fps=DEMO/, { timeout: 30_000 })
  await page.getByText("DEMO DEALER").first().waitFor({ timeout: 60_000 })
  await page.getByText(/made-up shop/).waitFor()

  if (errors.length) fail("page errors: " + errors.join("; "))
  else console.log("smoke test passed")
} catch (e) {
  fail(e.message)
} finally {
  await browser.close()
  server.close()
}
