# Play Store listing — ready to paste

Fill in before submitting: **contact email** (Play Console and `docs/privacy.html`) and the **privacy policy link**.
Pictures are in `docs/store/` (make them again with `npm run build && npm run images`).

## App name (max 30)

DealerHisab

## Short description (max 80)

**English:** Mila, Baaki and stock accounts for Bihar ration dealers. Not a government app.

**Hindi:** बिहार राशन डीलर के लिए मिला, बाकी और स्टॉक का हिसाब। सरकारी ऐप नहीं।

## Full description (max 4000)

**English**

DealerHisab helps ration shop (FPS) dealers in Bihar keep track of the month's distribution.

This is a private app. It is NOT a government app and is not affiliated with the Government of Bihar.
Data source: https://epos.bihar.gov.in/

What you can do:
• Mila: see which cards collected ration this month, with date, time, wheat and rice
• Baaki: see which cards have not come yet, counted from the last 3 or 6 months or your own card list
• Other-shop check: press a button to see which Baaki cards took ration at another shop in your block
• Stock: see the ePoS stock register after typing the captcha
• Call or WhatsApp one card holder at a time, if you have saved their number
• Day-wise and month-wise charts
• English and Hindi, with dark mode

Your data:
• Saved only on your phone. We have no server and no login.
• No ads and no tracking.
• Delete everything any time in Settings.

The app needs internet to read the ePoS portal. If the portal is down, your last saved data is shown.
To try the app without a shop, use DEMO as the FPS ID.

**Hindi**

DealerHisab बिहार के राशन दुकान (FPS) डीलरों को महीने के वितरण का हिसाब रखने में मदद करता है।

यह एक निजी ऐप है। यह सरकारी ऐप नहीं है और बिहार सरकार से संबद्ध नहीं है।
डेटा स्रोत: https://epos.bihar.gov.in/

आप क्या कर सकते हैं:
• मिला: इस महीने किन कार्डों ने राशन लिया, तारीख, समय, गेहूं और चावल के साथ
• बाकी: कौन से कार्ड अभी नहीं आए, पिछले 3 या 6 महीने या आपकी अपनी सूची से गिनकर
• दूसरी दुकान की जाँच: बटन दबाकर देखें कि किन बाकी कार्डों ने आपके ब्लॉक की दूसरी दुकान से राशन लिया
• स्टॉक: कैप्चा लिखकर ePoS स्टॉक रजिस्टर देखें
• नंबर सेव हो तो एक बार में एक कार्डधारक को कॉल या WhatsApp करें
• दिन और महीने के हिसाब से चार्ट
• हिंदी और अंग्रेज़ी, डार्क मोड के साथ

आपका डेटा:
• सिर्फ़ आपके फ़ोन में सेव होता है। हमारा कोई सर्वर या लॉगिन नहीं है।
• कोई विज्ञापन नहीं, कोई ट्रैकिंग नहीं।
• सेटिंग्स से कभी भी सब कुछ हटाएँ।

ePoS पोर्टल पढ़ने के लिए इंटरनेट चाहिए। पोर्टल बंद हो तो आखिरी सेव डेटा दिखता है।
बिना दुकान के ऐप देखने के लिए FPS ID में DEMO लिखें।

## Pictures

| Play Console field | File |
|---|---|
| App icon 512×512 | `docs/store/icon-512.png` |
| Feature graphic 1024×500 | `docs/store/feature-1024x500.png` |
| Phone screenshots | `docs/store/screenshot-*.png` (made-up demo data) |

## App access (for Google's reviewers)

Say that some functionality is restricted, and paste:

> No login is needed. The app normally needs a ration shop's FPS ID, and the ePoS portal may not answer outside India.
> To see everything with made-up data: on the first screen tap "Try with demo data (DEMO)" (in Hindi: "डेमो डेटा से देखें (DEMO)"; English is at the top right), or enter DEMO as the FPS ID.
> For card details and the stock register, type the characters shown in the demo captcha picture.

## Data safety

Google counts data as "collected" when the app sends it off the phone, even if it does not come to us.
The app sends the FPS ID and, for card details, the ration card number to the ePoS portal, so "no data collected" would not be accurate.

| Question | Answer |
|---|---|
| Does the app collect or share required user data types? | **Yes** |
| Is all data encrypted in transit? | **Yes** (HTTPS) |
| Can users request data deletion? | We hold no data. Users delete what is on the phone in Settings → Clear all data. |
| Data type | **Personal info → User IDs** (FPS ID, ration card number) |
| Collected / shared | **Collected.** Not marked as shared: it is sent only when the dealer opens a shop or card or presses a button |
| Processed ephemerally? | **No** (we can't promise how the portal handles it) |
| Required or optional? | **Required** |
| Purpose | **App functionality** |
| Names, phone numbers, location, contacts, files, diagnostics | **Not collected**: names and phone numbers stay on the phone |

Read Google's definitions in the form once more before submitting; the answers are your declaration.

## Content rating

Category: **Utility, productivity, communication or other**. Answer **No** to violence, fear, sexual content,
gambling, bad language, drugs, user-to-user chat, sharing location and buying digital goods. Expected rating: Everyone / 3+.

## Other declarations

| Section | Answer |
|---|---|
| Government apps | **No**, not developed by or for a government. Source of government information: https://epos.bihar.gov.in/ |
| Ads | No |
| Target audience | 18 and over |
| News app | No |
| Financial features | None |
| Health features | None |
| Category | Business |
