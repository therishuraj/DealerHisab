# DealerHisab

An Android app that helps Bihar ration shop (FPS) dealers track their monthly distribution: how many cards have collected ration, which cards are still pending (*baaki*), day-wise trends, and a simple stock register. Hindi, English and Hinglish, with dark mode.

> **Not affiliated with the Government of Bihar.** Data comes from the public Bihar ePoS portal (`epos.bihar.gov.in`).

## How it works

There is **no server**. Everything happens on the dealer's phone:

1. The dealer types their FPS ID. The app finds the shop on the portal (once) and remembers it.
2. The phone downloads that shop's monthly records from the portal and **saves them on the phone** (IndexedDB). Nothing is sent anywhere else.
3. The month on screen is fetched from the portal when a shop or month is opened, then reused until the dealer taps 🔄. Older months used for Baaki and trends come from the saved copy. If the portal is down, the last saved data is shown with the time it was saved.
4. **Mila** counts cards; every transaction is kept (a card that came twice shows "2×"). Tap a card to see each visit: date, time, wheat/rice kg, receipt, finger/iris.
5. **Baaki** = unique cards of the last 3 months (or 6, or an uploaded registered list — chosen in Settings) − this month's Mila.
6. Full card details (members, mobile, ration left) and the stock register need the portal's captcha, which **the dealer types**. Results are saved on the phone.
7. **Other-shop check:** when the dealer presses "Dusri dukaan check karein" on the Baaki screen, the app reads the transaction lists of the other shops in the same block (2 at a time, dropping to 1 if ePoS is slow) and moves Baaki cards found there to a 3rd tab, "Dusri dukaan se liya". It never starts by itself. Only matches are saved. Next time only shops with new transactions are read again. A card can also be moved there by hand (one tap + confirm), and loaded card details update it too.
8. Phone numbers come from card details, a CSV column (`mobile`), or are typed in. With a number, a Baaki row shows Call and WhatsApp for **that one person**; the dealer presses call/send. There is no bulk messaging or auto-calling.

Portal requests identify honestly as `DealerHisab/0.2` (no fake browser headers), go at most 2 at a time with a pause between them, and are only made for the shop the dealer opens and the other shops of its block (other-shop check).

In a normal web browser the app runs in **demo mode** with made-up data, because browsers block requests to the portal. Use the Android app for real data.

## Run it

Requires Node.js 20+.

```bash
npm ci
```

```bash
npm run dev          # browser preview (demo data) at http://localhost:3001
```

```bash
npm test             # unit tests
npm run typecheck
npm run lint
```

```bash
npx playwright install chromium   # once
npm run build && npm run e2e      # browser smoke test
```

### Build the Android app

Requires Java 21 and the Android SDK (or Android Studio).

```bash
npm run cap:sync     # builds the web app into out/ and copies it into android/
```

```bash
cd android && ./gradlew assembleDebug
```

The APK is at `android/app/build/outputs/apk/debug/app-debug.apk`. Every push also builds it in GitHub Actions (download it from the run's **Artifacts**).

## Project layout

| Path | What |
|---|---|
| `app/` | Screens (Next.js, exported as static files) |
| `components/` | Charts, stat cards, lists |
| `lib/api.ts` | Data layer used by the screens: fetch, cache, calculate |
| `lib/portal.ts` | Portal requests from the phone (honest headers, throttled) |
| `lib/store.ts` | On-phone storage (IndexedDB, versioned schema) |
| `lib/logic.ts` | Pure calculations (pending list, merge, parsing) |
| `lib/demo.ts` | Made-up data for the browser preview and tests |
| `android/` | Capacitor Android project |
| `tests/`, `e2e/` | Unit tests and a browser smoke test |
| `docs/` | Portal API notes and design mockups |
| `legacy/` | Earlier server-based versions, kept for reference |

## Before publishing on Google Play

- Say in the listing that the app is **not affiliated with the government** and link to `epos.bihar.gov.in`.
- Publish a privacy policy stating that data stays on the phone.
- Check the portal's terms of use; ideally inform or ask NIC / the Food & Consumer Protection Department.
- Note: anyone can type any FPS ID, so the app shows the same data the portal shows publicly. Don't advertise it as private to the dealer.

## Known limits

- The portal's API is unofficial and may change or block requests at any time.
- No login: the phone's owner sees whatever shops they look up.
- Portal responses were checked against saved captures, not live (the portal only answers Indian IPs).
- The other-shop check only covers the same block; cards that took ration elsewhere stay Baaki unless their card details are loaded or they are marked by hand.
- "Adhura" (partly collected) is only known for cards whose full details were loaded.
- Later: login, WhatsApp Business API and IVR (paid services).
