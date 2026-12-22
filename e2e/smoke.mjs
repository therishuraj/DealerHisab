// Browser smoke test of the built app (demo mode). Run: npm run build && npm run e2e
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
  await page.getByRole("dialog").getByRole("button", { name: /full details|poori details|पूरा विवरण/i }).click()
  const img = page.getByRole("dialog").locator("img[alt=captcha]")
  await img.waitFor({ timeout: 10_000 })
  const svg = Buffer.from((await img.getAttribute("src")).split(",")[1], "base64").toString()
  await page.getByRole("dialog").getByPlaceholder("Captcha").fill(/>(\w+)<\/text>/.exec(svg)[1])
  await page.getByRole("dialog").getByRole("button", { name: /^Load$/ }).click()
  await page.getByText("DEMO MEMBER 1").first().waitFor({ timeout: 10_000 })
  await page.keyboard.press("Escape")
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()

  await page.goto(base + "/dashboard/pending/?fps=122300000001")
  await page.getByText(/Bilkul nahi aaye|Did not come/).first().waitFor({ timeout: 60_000 })

  // The other-shop check must not start by itself, only from the button
  const scanLine = page.getByText(/Checking other shops|Block ki dusri dukaan|Other shops in the block checked/)
  const scanButton = page.getByRole("button", { name: /Dusri dukaan check karein|Check other shops/ })
  await scanButton.waitFor()
  await page.waitForTimeout(3000)
  if (await scanLine.count()) fail("the other-shop check started without the button")
  await scanButton.click()
  await page.getByText(/Checking other shops|check ho rahi hain/).first().waitFor({ timeout: 10_000 })
  await page.getByText(/Other shops in the block checked|check ho gayi/).first().waitFor({ timeout: 60_000 })

  await page.goto(base + "/settings/?fps=122300000001")
  await page.getByText(/Only on this phone|Sirf is phone par/).first().waitFor()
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
