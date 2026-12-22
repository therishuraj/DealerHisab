# Tasks for Claude Code

Read CLAUDE.md and docs/PLAY_STORE_GUIDE.md first. Follow every rule in CLAUDE.md (no captcha bypass, data stays on the phone, honest User-Agent, max 2 requests at a time, one-person call/WhatsApp only, not a government app).

Work through the tasks below in order. For each task:
- make a new branch, keep the change small and focused
- add or update tests (vitest) for any logic you add
- run: npm run typecheck, npm run lint, npm test, npm run build, npm run e2e
- show me what changed and wait for my OK before committing or pushing
- if something needs my decision or real data you don't have, stop and ask - don't guess

## TASK 1 - Other-shop check becomes a button
- Today it starts automatically after the dashboard/Baaki load (startScan in app/dashboard/page.tsx and app/dashboard/pending/page.tsx). Remove the automatic start.
- Add a button on the Baaki screen: "Dusri dukaan check karein". It runs the same scan (lib/scan.ts) with the existing progress line, and a short note of what it reads and saves (only matches: RC, shop, date, kg).
- Add a feature flag in one place, e.g. lib/plan.ts with isPaid(), returning true for now. The button checks it. Later Google Play Billing will set it. Don't build login or billing yet.

## TASK 2 - Play Store prep (Step 2 of docs/PLAY_STORE_GUIDE.md)
- Upgrade Capacitor to a version whose targetSdk meets Google Play's current requirement for new apps; tell me the version and the target API, and re-test everything.
- Release signing: read keystore path/passwords from android/keystore.properties (gitignored) or environment variables; add npm scripts / README notes to build a signed .aab. Never create or commit a keystore.
- Proper app icon (simple, not government-looking, no emblem) and splash.
- "Not affiliated with the Government of Bihar; data source: https://epos.bihar.gov.in/" in Settings/About and on first launch.
- Demo FPS ID for Google reviewers: typing DEMO as FPS ID uses lib/demo.ts made-up data, even inside the Android app.
- docs/privacy.html for GitHub Pages: what is stored (FPS data, card numbers, member names from RC details, phone numbers typed by the dealer), that it stays on the phone, nothing sent to our servers, how to delete (Settings -> clear data).
- docs/store-listing.md: app name, short and full description in Hindi and English, Data safety answers, content rating answers, government-apps declaration.

## TASK 3 - Stock matching
- Dealer enters physical count (wheat, rice in kg) for today.
- Compare with expected balance from the saved stock register (lib/api.ts fetchStockRegister / getSavedStockRegister) and show the gap per item, green/red.
- Save the counts on the phone with date; show the last few checks.

## TASK 4 - Inspection PDF
- One tap from the Stock screen: monthly report shaped like the paper stock register (opening, received, distributed, balance, physical count, gap) + Mila/Baaki totals.
- Generate on the phone, share via Android share sheet. Watch out: Hindi (Devanagari) text often renders wrongly in PDF libraries - test it, or use English labels if it can't be fixed reliably.

## TASK 5 - Commission calculator
- Dealer sets commission rate per quintal for wheat and rice in Settings (rates change - never hardcode).
- Show expected commission for the month from distributed kg, and let the dealer mark it received.

## TASK 6 - Month-end checklist
- Dealer sets the distribution closing date in Settings.
- Card on dashboard: days left, Baaki count, stock left; nothing else.

## TASK 7 - ePoS error guide (offline, Hindi)
- Searchable list: error / meaning / what to do.
- Do NOT invent error codes or fixes. Create the screen and the data file with a few placeholder rows marked "to be filled", and ask me for the real list.

## TASK 8 - Cleanup
- Delete legacy/ and the legacy job in .github/workflows/ci.yml; update README.
- Replace the PHH/AAY pie chart with a single text line.
- Keep only Hindi and English in the UI; remove Hinglish from useL (lib/tr.ts) and all call sites.

## TASK 9 - CI: APK for my phone
- On every push to main, besides the existing artifact, publish the debug APK to a GitHub Release (e.g. a rolling "latest-debug" pre-release) so I can download it from my phone.

## Not now (don't build)
Login, Play Billing, ads, IVR, bulk WhatsApp, cloud backup, SQLite migration.

Start with Task 1. Before writing code, give me a short plan for it.
