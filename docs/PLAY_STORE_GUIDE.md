# DealerHisab — Google Play Store guide

Step-by-step, from nothing to "live on Play Store".
**You** = steps only you can do. **Claude** = steps I do in the code.

Rough time: 1–2 days of setup, then 14 days of testing, then a few days of review.

---

## Step 1 — Create a Play Console account (You)

1. Open https://play.google.com/console and sign in with the Google account you want to own the app.
   Use an account you will keep for years; the app can't easily be moved later.
2. Choose **"Yourself"** (personal account).
3. Pay the one-time **US$25** fee.
4. Verify your identity (government ID) and your phone number / email.
   Verification can take a few days, so start this first.

## Step 2 — Get the app ready for Play (Claude)

Done in the code, then you pull it from GitHub:

- [ ] Upgrade Capacitor so the app targets the Android version Play currently requires
      (Play rejects new apps that target Android 14 / API 34).
- [ ] Release build setup: Play wants an **.aab** file, signed with your key (Step 3).
      The key and password are read from a file that is never committed.
- [ ] Real app icon (replaces the default Capacitor icon).
- [ ] "Not a government app" note inside the app (Settings / About) with the ePoS website as data source.
- [ ] A **demo FPS ID** so Google's reviewers can try the app without real dealer data (see Step 6, App access).
- [ ] Privacy policy page, hosted free on GitHub Pages from your repo.
- [ ] Store pictures: 512×512 icon, 1024×500 feature graphic, phone screenshots.
- [ ] Store text in Hindi and English (Step 5).
- [ ] Ready answers for the Data safety form and content rating (Step 6).

## Step 3 — Create your signing key (You, once, on your computer)

Run this in a terminal (needs Java, which Android Studio includes):

```bash
keytool -genkeypair -v -keystore dealerhisab-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

It asks for a password and your name/city. Then:

- Keep `dealerhisab-upload.jks` and its password in **two safe places** (e.g. a pen drive + Google Drive).
- **Never** put it in the GitHub repo and never send it to anyone (including Claude).
- Play Console will use **Play App Signing**: Google keeps the final key, this one is only your "upload key".
  If you lose it, Google support can reset it, but it takes time.

## Step 4 — Build the release file (You)

After Step 2 is pushed, in the project folder:

```bash
npm ci
```

```bash
npm run build && npx cap sync android
```

```bash
cd android && ./gradlew bundleRelease
```

The file to upload is `android/app/build/outputs/bundle/release/app-release.aab`.
(Exact signing setup instructions will be in the README after Step 2.)

## Step 5 — Create the app in Play Console (You)

1. **Create app** → name `DealerHisab`, language Hindi or English, **App**, **Free**.
   Free apps can never be changed to paid later.
2. **Store listing** — paste the text and upload the pictures from Step 2:
   - App name (max 30 characters)
   - Short description (max 80)
   - Full description (max 4000) — must say it is **not** a government app
   - Icon 512×512, feature graphic 1024×500, at least 2 phone screenshots
   - Category: **Business** (or Productivity); contact email

## Step 6 — Fill "App content" (You, with my ready answers)

Play Console → Policy → App content. Each section must be finished:

| Section | Answer (draft) |
|---|---|
| Privacy policy | Link to the GitHub Pages page from Step 2 |
| App access | "Some functions need login/ID" → give the **demo FPS ID** and simple steps for reviewers |
| Ads | No ads |
| Content rating | Fill the questionnaire: utility/business app, no violence etc. → "Everyone/3+" |
| Target audience | 18 and over |
| News app | No |
| Data safety | Data is fetched from the ePoS portal and stored **only on the phone**; nothing sent to our servers; phone numbers typed by the dealer stay on the phone. I'll give the exact ticks. |
| Government apps | Declare it is **not** from or affiliated with any government, and give the ePoS website as data source |
| Financial features | None |

## Step 7 — Closed testing, 14 days (You)

Required for new personal accounts before going public.

1. **Testing → Closed testing → Create track.**
2. Add testers: **at least 12** Gmail addresses (invite 15–20 to be safe), as a list or a Google Group.
3. Upload the `.aab` from Step 4 → **Review release** → **Start rollout**.
4. Copy the **opt-in link** and send it to testers on WhatsApp. Each tester:
   opens link → "Become a tester" → installs from Play Store.
5. Testers must stay joined **14 days in a row** and should open the app on several days.
6. Collect feedback. Bugs → tell Claude → new version → upload it to the same track
   (raise version; the 14 days do not restart).

Good testers: other FPS dealers — they can check Mila/Baaki against their real ePoS numbers.

## Step 8 — Apply for production (You)

After 14 days: **Dashboard → Apply for production**.
Answer the questions honestly (how you found testers, what feedback you got, what you changed).
Google usually replies within about 7 days.

## Step 9 — Publish (You)

**Production → Create release** → upload the latest `.aab` → roll out.
First review can take a few days. Then the app is searchable on Play Store.

## Later updates

Every update: Claude raises `versionCode` / `versionName` → you build (Step 4) → upload to Production.

---

Rules and numbers (fees, tester count, Android version) change from time to time —
Play Console always shows the current requirement when you upload.
