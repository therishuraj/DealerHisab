# DealerHisab — notes for Claude

Android app for Bihar ration-shop (FPS) dealers. It reads the dealer's ePoS data
from the public Bihar ePoS portal and keeps everything **on the phone**.

## Stack

- Next.js 14 App Router, **static export** (`out/`), routes use query strings (`/dashboard/?fps=&m=&y=`).
- Capacitor 8 Android shell (Node 22, Java 21, target API 36) (`android/`); portal requests go through CapacitorHttp.
- IndexedDB via `idb` (`lib/store.ts`, DB version 3 — add a migration when changing stores).
- In a normal browser the app uses made-up demo data (`lib/demo.ts`); real data only inside the Android app.
  FPS ID `DEMO` shows demo data inside the app too.

## Commands

```bash
npm run dev         # browser preview with demo data, http://localhost:3001
npm run typecheck
npm run lint
npm test            # vitest (fake-indexeddb)
npm run e2e         # Playwright smoke test against out/ (run `npm run build` first)
npm run cap:sync    # build + copy into android/
cd android && ./gradlew assembleDebug   # needs Android SDK (ANDROID_HOME)
```

Run typecheck, lint, tests and e2e before calling a change done.

## Code map

- `lib/portal.ts` — request queue: 2 at a time, 300 ms between starts, backs off when the portal is slow.
- `lib/api.ts` — everything the screens call (stats, Mila, Baaki, RC details, stock register).
- `lib/scan.ts` — "Dusri dukaan se liya" check of the other shops in the block, started only by the Baaki button
  (neighbour shops first; next time only shops with new transactions). It reads every shop that gave ration,
  because regular visitors may collect at their own home shop. "कहीं नहीं लिया" shows only after every shop was read.
- `app/dashboard/page.tsx` — the main screen; Mila and Baaki are tabs in one box (`components/DistributedList.tsx`,
  `components/BaakiList.tsx`) where only the cards scroll. There is no separate Baaki screen and no page size.
- `components/NativeShell.tsx` + `lib/prefs.ts` — first screen: opened fresh → the shop's dashboard; back from recent
  apps → the screen last used. The FPS ID page shows first only when no shop was opened yet.
- `lib/phone.ts` + `android/.../PhonePlugin.java` — our own small Android plugin: how the app was started, saving a
  CSV in the phone's Download folder (a normal web download does nothing inside the app), and the colours of the phone's own strips.
- `app/globals.css` — all colours, day and night, as `--nm-*` variables (4.5 : 1 contrast or better); use these, not new hex colours.
  Three levels of depth: list rows flat (`nm-row`), boxes with a very soft shadow (`nm-raised*`), buttons and boxes you can tap raised (`nm-btn-*`, `nm-tap`).
  Only four text sizes: 30 big numbers, 18 headings, 16 text, 14 smallest. Buttons are at least 44px high.
- `components/Icon.tsx` — the app's line icons; no emojis on the screens (only in the WhatsApp text of a shared list).
- `openSavedMonth` in `lib/api.ts` — a saved month is shown at once and updated from ePoS behind it.
- `lib/rcfile.ts` — reads the uploaded RC list (Excel .xlsx or CSV); must never take Aadhaar or FPS ID columns for RC numbers.
- `lib/logic.ts` — pure parsing/calculation functions (unit-tested in `tests/logic.test.ts`).
- `docs/portal_api.md` — the ePoS endpoints and reply formats.
- `docs/PLAY_STORE_GUIDE.md` — publishing plan.

## Rules (do not break)

- **Never solve or bypass the portal captcha automatically.** The dealer types it.
- Honest User-Agent (`DealerHisab/x.y (Android app for FPS dealers)`); no fake Origin/Referer headers.
- Don't raise request speed beyond 2 at a time without the owner's decision; the portal is a government server.
- Data stays on the phone. The other-shop scan saves only matches (RC, shop, date, kg), never other dealers' lists.
- `.har` captures contain real people's data: never commit them; tests use made-up fixtures only.
- Call / WhatsApp buttons are for **one person at a time** — no bulk sending, no loops.
- The app is **not** a government app and must not look like one.
- Keystores (`*.jks`, `*.keystore`) and signing passwords never go in the repo.
- UI text comes in English and Hindi via `useL` (`lib/tr.ts`): `L("English", "हिंदी")`. Hindi is the default.

## Planned later

Login/signup (then show the "not a government app" notice once at signup with a tap, and as a plain line at login; until then once on first launch), WhatsApp Business API (paid), IVR calls (paid), Play Store release (see guide).
