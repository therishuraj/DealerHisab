/** Supported UI languages */
export type Lang = "en" | "hi" | "hl"

export const LANG_LABELS: Record<Lang, string> = {
  en: "English",
  hi: "हिंदी",
  hl: "Hinglish",
}

export const MONTH_NAMES: Record<Lang, string[]> = {
  en: ["January","February","March","April","May","June","July","August","September","October","November","December"],
  hi: ["जनवरी","फ़रवरी","मार्च","अप्रैल","मई","जून","जुलाई","अगस्त","सितंबर","अक्टूबर","नवंबर","दिसंबर"],
  hl: ["January","February","March","April","May","June","July","August","September","October","November","December"],
}

export function mName(month: number, lang: Lang): string {
  return MONTH_NAMES[lang][month - 1] ?? ""
}

type Strings = {
  // App identity
  appName: string
  tagline: string
  homeTagline: string
  homeSubtitle: string

  // Home / discovery
  enterFpsId: string
  fpsHint: string
  fpsIdPlaceholder: string
  discoverBtn: string
  validFpsError: string
  notFoundError: string
  serverError: string
  discoverySub: string
  firstTimeNote: string
  firstTimeFull: string
  cancelBtn: string
  recentShops: string
  districtHint: string
  discovering: string
  discoverDesc: string

  // Discovery steps
  stepBlocks: string
  stepDealers: string
  stepCache: string
  stepReady: string

  // How it works
  howItWorks: string
  howStep1Title: string
  howStep1Desc: string
  howStep2Title: string
  howStep2Desc: string
  howStep3Title: string
  howStep3Desc: string

  // Footer
  footerDisclaimer: string

  // Common
  loading: string
  dashboard: string
  pending: string
  stock: string
  distributed: string
  total: string
  search: string
  page: string
  noRecord: string
  allCollected: string
  dataFetchedAt: string
  nightlyRefresh: string
  refresh: string
  prevPage: string
  nextPage: string
  pageLabel: string
  downloadCsv: string
  uploadMaster: string
  saveBtn: string
  savingBtn: string
  notes: string
  yearLabel: string
  monthLabel: string
  uploading: string
  of: string
  recordsPage: string

  // Stat cards
  totalCards: string
  vitranPct: string
  isMonth: string
  subMilGaye: string
  baaki: string
  portabilityReason: string
  pendingCards: string
  portability: string
  portabilityNote: string
  staleWarning: string

  // Dashboard page
  staleCachedData: string
  staleHPehleKa: string
  vitranProgress: string
  milaLabel: string
  totalLabel: string
  pendingList: string
  cardsBaaki: string
  stockRegister: string
  stockDesc: string
  portabilityWhyTitle: string
  portabilityPre: string
  extraCards: string
  portabilityPost: string
  portabilityLine2: string
  registeredColon: string
  actualColon: string
  registeredBadge: string
  portabilityBadge: string
  tabMila: string
  tabBaaki: string
  cardsAbhiTak: string
  registeredMeinSe: string
  aaChuke: string
  fullPendingList: string
  loadingData: string
  firstTimeSlow: string
  errorTitle: string
  wapasJao: string

  // DayWiseChart
  dayWiseTitle: string
  noDataMonth: string
  cardsLabel: string

  // TrendChart
  trendTitle: string
  noTrendData: string
  vitrit: string

  // SchemePieChart
  schemeSplit: string

  // DistributedList
  cardSearch: string
  colHash: string
  colCardNumber: string
  colDate: string
  colScheme: string

  // Pending page
  pendingListNav: string
  statTotal: string
  statMila: string
  statBaaki: string
  uploadMasterTitle: string
  uploadMasterDesc: string
  csvUploadBtn: string
  masterListUploaded: string
  updateCsv: string
  rcSearch: string
  pendingCardsMeta: string
  sabhi: string
  whatsappShareBtn: string

  // WhatsApp message parts
  waPendingList: string
  waTotal: string
  waMila: string
  waBaaki: string
  waBaakiCards20: string
  waMorePre: string
  waMorePost: string
  waFrom: string

  // Stock page
  stockRegisterNav: string
  gehuWheat: string
  chawalRice: string
  predictionTitle: string
  predBasis: string
  predAvgCards: string
  gehuChahiye: string
  chawalChahiye: string
  quintals: string
  stockEntry: string
  wheatAllocatedField: string
  wheatDistField: string
  riceAllocatedField: string
  riceDistField: string
  wheatBalance: string
  riceBalance: string
  notesOptional: string
  notesPlaceholder: string
  allotted: string
  vitritRow: string
  balanceRow: string
  biharPdsBadge: string
  settingsTitle: string
  profileTitle: string

  // Legacy keys (kept for backward compat)
  whatsappShare: string
  monthPrediction: string
  wheatAllocated: string
  wheatDistributed: string
  riceAllocated: string
  riceDistributed: string
  balance: string
}

const EN: Strings = {
  appName: "DealerHisab",
  tagline: "Bihar PDS Dashboard",
  homeTagline: "FPS Dealers' Own Tool",
  homeSubtitle: "Complete accounts without login",

  enterFpsId: "Enter your FPS ID",
  fpsHint: "Any Bihar FPS ID (8–14 digits)",
  fpsIdPlaceholder: "FPS ID (e.g. 122300000001)",
  discoverBtn: "Find My Shop",
  validFpsError: "Please enter a valid FPS ID (8+ digits)",
  notFoundError: "FPS ID not found on Bihar portal. Please check the ID.",
  serverError: "Could not reach the Bihar ePoS portal. Check your internet and try again.",
  discoverySub: "Fetching data from portal...",
  firstTimeNote: "First time: 20–40 seconds",
  firstTimeFull: "First time: 20–40 seconds · instant later",
  cancelBtn: "Cancel",
  recentShops: "Recent Shops",
  districtHint: "District",
  discovering: "Looking up shop...",
  discoverDesc: "Fetching from Bihar portal",

  stepBlocks: "Fetching blocks from portal...",
  stepDealers: "Finding dealers...",
  stepCache: "Caching data...",
  stepReady: "Ready!",

  howItWorks: "How It Works",
  howStep1Title: "Enter FPS ID",
  howStep1Desc: "Enter any Bihar FPS ID",
  howStep2Title: "View Dashboard",
  howStep2Desc: "Complete distribution records in one place",
  howStep3Title: "Create Report",
  howStep3Desc: "Download list or share on WhatsApp",

  footerDisclaimer: "Data from epos.bihar.gov.in · Not affiliated with the Government of Bihar · Your data stays on this phone",

  loading: "Loading...",
  dashboard: "Dashboard",
  pending: "Pending",
  stock: "Stock",
  distributed: "Distributed",
  total: "Total",
  search: "Search",
  page: "Page",
  noRecord: "No records found",
  allCollected: "All cards collected!",
  dataFetchedAt: "Data fetched at",
  nightlyRefresh: "Auto-refreshes nightly",
  refresh: "Refresh",
  prevPage: "← Prev",
  nextPage: "Next →",
  pageLabel: "Page",
  downloadCsv: "⬇ CSV",
  uploadMaster: "Upload Beneficiary List",
  saveBtn: "💾 Save",
  savingBtn: "Saving...",
  notes: "Notes",
  yearLabel: "Year",
  monthLabel: "Month",
  uploading: "Uploading...",
  of: "of",
  recordsPage: "records · Page",

  totalCards: "Total Cards",
  vitranPct: "Distrib %",
  isMonth: "This month",
  subMilGaye: "All collected ✓",
  baaki: "Remaining",
  portabilityReason: "Portability",
  pendingCards: "Pending Cards",
  portability: "Portability",
  portabilityNote: "More than registered — portability cards included",
  staleWarning: "Data may be outdated — tap Refresh",

  staleCachedData: "Cached data ·",
  staleHPehleKa: "h ago",
  vitranProgress: "Distribution progress",
  milaLabel: "distributed",
  totalLabel: "total",
  pendingList: "Baaki Cards",
  cardsBaaki: "cards remaining",
  stockRegister: "Stock Register",
  stockDesc: "Wheat & rice accounts",
  portabilityWhyTitle: "% why? — Portability",
  portabilityPre: "Your shop received",
  extraCards: "extra cards",
  portabilityPost: "from another shop.",
  portabilityLine2: "In Bihar PDS, any card can get ration from any FPS.",
  registeredColon: "Registered:",
  actualColon: "Actual:",
  registeredBadge: "Registered:",
  portabilityBadge: "Portability:",
  tabMila: "✅ Received",
  tabBaaki: "⏳ Pending",
  cardsAbhiTak: "cards not yet collected",
  registeredMeinSe: "out of",
  aaChuke: "have collected",
  fullPendingList: "📋 View Full Baaki Cards →",
  loadingData: "Loading data from portal...",
  firstTimeSlow: "First time may take a moment",
  errorTitle: "Something went wrong",
  wapasJao: "Go Back",

  dayWiseTitle: "📅 Day-wise Distribution —",
  noDataMonth: "No data for this month",
  cardsLabel: "Cards",

  trendTitle: "📈 6 Month Trend",
  noTrendData: "No data found",
  vitrit: "Distributed",

  schemeSplit: "🥧 Scheme Split",

  cardSearch: "🔍 Card number search...",
  colHash: "#",
  colCardNumber: "Card Number",
  colDate: "Date",
  colScheme: "Scheme",

  pendingListNav: "📋 Baaki Cards",
  statTotal: "Total",
  statMila: "Received",
  statBaaki: "Remaining",
  uploadMasterTitle: "Upload Beneficiary Master List",
  uploadMasterDesc: "Upload RC numbers CSV — then individual pending cards will show.\nColumns: rc_number, scheme (optional), member_name (optional)",
  csvUploadBtn: "📂 Upload CSV",
  masterListUploaded: "Master list uploaded",
  updateCsv: "Update CSV",
  rcSearch: "🔍 RC number search...",
  pendingCardsMeta: "pending cards · Page",
  sabhi: "🎉 All cards have received ration!",
  whatsappShareBtn: "📲 Share on WhatsApp",

  waPendingList: "Baaki Cards —",
  waTotal: "Total",
  waMila: "Received",
  waBaaki: "Remaining",
  waBaakiCards20: "Remaining cards (first 20):",
  waMorePre: "... and",
  waMorePost: "more",
  waFrom: "_From DealerHisab_",

  stockRegisterNav: "🌾 Stock Register",
  gehuWheat: "Wheat",
  chawalRice: "Rice",
  predictionTitle: "📈 Next Month Prediction",
  predBasis: "month avg (",
  predAvgCards: " avg cards distributed)",
  gehuChahiye: "Wheat needed",
  chawalChahiye: "Rice needed",
  quintals: "quintals",
  stockEntry: "— Stock Entry",
  wheatAllocatedField: "🌾 Wheat Allocated (kg)",
  wheatDistField: "🌾 Wheat Distributed (kg)",
  riceAllocatedField: "🍚 Rice Allocated (kg)",
  riceDistField: "🍚 Rice Distributed (kg)",
  wheatBalance: "Wheat balance",
  riceBalance: "Rice balance",
  notesOptional: "Notes (optional)",
  notesPlaceholder: "Any notes...",
  allotted: "Allotted",
  vitritRow: "Distributed",
  balanceRow: "Balance",

  whatsappShare: "Share on WhatsApp",
  monthPrediction: "Next Month Prediction",
  wheatAllocated: "Wheat Allocated (kg)",
  wheatDistributed: "Wheat Distributed (kg)",
  riceAllocated: "Rice Allocated (kg)",
  riceDistributed: "Rice Distributed (kg)",
  balance: "Balance",
  biharPdsBadge: "Bihar PDS",
  settingsTitle: "Settings",
  profileTitle: "Shop Profile",
}

const HI: Strings = {
  appName: "राशनडैश",
  tagline: "बिहार PDS डैशबोर्ड",
  homeTagline: "FPS डीलरों का अपना टूल",
  homeSubtitle: "बिना लॉगिन के पूरा हिसाब",

  enterFpsId: "अपना FPS ID डालें",
  fpsHint: "बिहार का कोई भी FPS ID (8–14 अंक)",
  fpsIdPlaceholder: "FPS ID (जैसे 122300000001)",
  discoverBtn: "मेरी दुकान खोजें",
  validFpsError: "सही FPS ID डालें (8+ अंक)",
  notFoundError: "FPS ID बिहार पोर्टल पर नहीं मिला। ID जांचें।",
  serverError: "बिहार ePoS पोर्टल से कनेक्ट नहीं हो पाया। इंटरनेट चेक करके फिर कोशिश करें।",
  discoverySub: "पोर्टल से डेटा आ रहा है...",
  firstTimeNote: "पहली बार: 20–40 सेकंड",
  firstTimeFull: "पहली बार: 20–40 सेकंड · बाद में तुरंत",
  cancelBtn: "रद्द करें",
  recentShops: "हाल की दुकानें",
  districtHint: "जिला",
  discovering: "दुकान खोजी जा रही है...",
  discoverDesc: "बिहार पोर्टल से डेटा आ रहा है",

  stepBlocks: "पोर्टल से ब्लॉक ला रहा है...",
  stepDealers: "डीलर खोज रहा है...",
  stepCache: "डेटा कैश कर रहा है...",
  stepReady: "तैयार!",

  howItWorks: "यह कैसे काम करता है?",
  howStep1Title: "FPS ID डालें",
  howStep1Desc: "बिहार का कोई भी FPS ID डालें",
  howStep2Title: "डैशबोर्ड देखें",
  howStep2Desc: "वितरण का पूरा हिसाब एक जगह",
  howStep3Title: "रिपोर्ट बनाएं",
  howStep3Desc: "लिस्ट डाउनलोड या WhatsApp पर शेयर करें",

  footerDisclaimer: "डेटा epos.bihar.gov.in से · बिहार सरकार से संबद्ध नहीं · आपका डेटा केवल इस फ़ोन पर रहता है",

  loading: "लोड हो रहा है...",
  dashboard: "डैशबोर्ड",
  pending: "बाकी",
  stock: "स्टॉक",
  distributed: "वितरित",
  total: "कुल",
  search: "खोजें",
  page: "पृष्ठ",
  noRecord: "कोई रिकॉर्ड नहीं मिला",
  allCollected: "सभी कार्डों को राशन मिल गया!",
  dataFetchedAt: "डेटा लिया गया",
  nightlyRefresh: "रात को स्वतः अपडेट होता है",
  refresh: "रिफ्रेश",
  prevPage: "← पहले",
  nextPage: "आगे →",
  pageLabel: "पृष्ठ",
  downloadCsv: "⬇ CSV",
  uploadMaster: "लाभार्थी सूची अपलोड करें",
  saveBtn: "💾 सहेजें",
  savingBtn: "सहेज रहा है...",
  notes: "नोट्स",
  yearLabel: "वर्ष",
  monthLabel: "महीना",
  uploading: "अपलोड हो रहा है...",
  of: "में से",
  recordsPage: "रिकॉर्ड · पृष्ठ",

  totalCards: "कुल कार्ड",
  vitranPct: "वितरण %",
  isMonth: "इस माह",
  subMilGaye: "सभी मिल गए ✓",
  baaki: "बाकी",
  portabilityReason: "पोर्टेबिलिटी",
  pendingCards: "बाकी कार्ड",
  portability: "पोर्टेबिलिटी",
  portabilityNote: "पंजीकृत से अधिक — पोर्टेबिलिटी कार्ड शामिल",
  staleWarning: "डेटा पुराना हो सकता है — रिफ्रेश करें",

  staleCachedData: "कैश डेटा ·",
  staleHPehleKa: "घंटे पहले का",
  vitranProgress: "वितरण प्रगति",
  milaLabel: "वितरित",
  totalLabel: "कुल",
  pendingList: "बाकी सूची",
  cardsBaaki: "कार्ड बाकी",
  stockRegister: "स्टॉक रजिस्टर",
  stockDesc: "गेहूं-चावल का हिसाब",
  portabilityWhyTitle: "% क्यों? — पोर्टेबिलिटी",
  portabilityPre: "आपकी दुकान पर",
  extraCards: "अतिरिक्त कार्ड",
  portabilityPost: "किसी दूसरी दुकान से आए।",
  portabilityLine2: "बिहार PDS में कोई भी कार्ड किसी भी FPS से राशन ले सकता है।",
  registeredColon: "पंजीकृत:",
  actualColon: "वास्तविक:",
  registeredBadge: "पंजीकृत:",
  portabilityBadge: "पोर्टेबिलिटी:",
  tabMila: "✅ मिला",
  tabBaaki: "⏳ बाकी",
  cardsAbhiTak: "कार्ड अभी तक नहीं आए",
  registeredMeinSe: "में से",
  aaChuke: "आ चुके हैं",
  fullPendingList: "📋 पूरी बाकी सूची देखें →",
  loadingData: "पोर्टल से डेटा आ रहा है...",
  firstTimeSlow: "पहली बार में थोड़ा समय लगता है",
  errorTitle: "कुछ गलत हुआ",
  wapasJao: "वापस जाएं",

  dayWiseTitle: "📅 दिन-वार वितरण —",
  noDataMonth: "इस महीने का डेटा नहीं मिला",
  cardsLabel: "कार्ड",

  trendTitle: "📈 6 महीने का ट्रेंड",
  noTrendData: "कोई डेटा नहीं मिला",
  vitrit: "वितरित",

  schemeSplit: "🥧 योजना विभाजन",

  cardSearch: "🔍 कार्ड नंबर खोजें...",
  colHash: "#",
  colCardNumber: "कार्ड नंबर",
  colDate: "तारीख",
  colScheme: "योजना",

  pendingListNav: "📋 बाकी सूची",
  statTotal: "कुल",
  statMila: "मिला",
  statBaaki: "बाकी",
  uploadMasterTitle: "लाभार्थी मास्टर सूची अपलोड करें",
  uploadMasterDesc: "RC नंबर का CSV अपलोड करें — तब व्यक्तिगत बाकी कार्ड दिखेंगे।\nColumns: rc_number, scheme (optional), member_name (optional)",
  csvUploadBtn: "📂 CSV अपलोड करें",
  masterListUploaded: "मास्टर सूची अपलोड हो गई",
  updateCsv: "CSV अपडेट करें",
  rcSearch: "🔍 RC नंबर खोजें...",
  pendingCardsMeta: "बाकी कार्ड · पृष्ठ",
  sabhi: "🎉 सभी कार्डों को राशन मिल गया!",
  whatsappShareBtn: "📲 WhatsApp पर शेयर करें",

  waPendingList: "बाकी सूची —",
  waTotal: "कुल",
  waMila: "मिला",
  waBaaki: "बाकी",
  waBaakiCards20: "बाकी कार्ड (पहले 20):",
  waMorePre: "... और",
  waMorePost: "और",
  waFrom: "_राशनडैश से_",

  stockRegisterNav: "🌾 स्टॉक रजिस्टर",
  gehuWheat: "गेहूं",
  chawalRice: "चावल",
  predictionTitle: "📈 अगले महीने का अनुमान",
  predBasis: "महीने के औसत के आधार पर (",
  predAvgCards: " औसत कार्ड वितरित)",
  gehuChahiye: "गेहूं चाहिए",
  chawalChahiye: "चावल चाहिए",
  quintals: "क्विंटल",
  stockEntry: "— स्टॉक एंट्री",
  wheatAllocatedField: "🌾 गेहूं आवंटित (kg)",
  wheatDistField: "🌾 गेहूं वितरित (kg)",
  riceAllocatedField: "🍚 चावल आवंटित (kg)",
  riceDistField: "🍚 चावल वितरित (kg)",
  wheatBalance: "गेहूं बैलेंस",
  riceBalance: "चावल बैलेंस",
  notesOptional: "नोट्स (वैकल्पिक)",
  notesPlaceholder: "कोई नोट्स...",
  allotted: "आवंटित",
  vitritRow: "वितरित",
  balanceRow: "बैलेंस",

  whatsappShare: "WhatsApp पर शेयर करें",
  monthPrediction: "अगले महीने का अनुमान",
  wheatAllocated: "गेहूं आवंटित (kg)",
  wheatDistributed: "गेहूं वितरित (kg)",
  riceAllocated: "चावल आवंटित (kg)",
  riceDistributed: "चावल वितरित (kg)",
  balance: "शेष",
  biharPdsBadge: "बिहार PDS",
  settingsTitle: "सेटिंग्स",
  profileTitle: "दुकान प्रोफ़ाइल",
}

const HL: Strings = {
  appName: "DealerHisab",
  tagline: "Bihar PDS Dashboard",
  homeTagline: "FPS Dealers Ka Apna Tool",
  homeSubtitle: "Bina login ke pura hisaab",

  enterFpsId: "Apna FPS ID enter karein",
  fpsHint: "Bihar ka koi bhi FPS ID (8–14 digits)",
  fpsIdPlaceholder: "FPS ID (jaise 122300000001)",
  discoverBtn: "Meri Dukaan Dhundho",
  validFpsError: "Valid FPS ID enter karein (8+ digits)",
  notFoundError: "FPS ID Bihar portal mein nahi mila. ID check karein.",
  serverError: "Bihar ePoS portal se connect nahi ho paya. Internet check karke dobara try karein.",
  discoverySub: "Portal se data aa raha hai...",
  firstTimeNote: "Pehli baar: 20–40 second",
  firstTimeFull: "Pehli baar: 20–40 seconds · baad mein instant",
  cancelBtn: "Cancel",
  recentShops: "Recent Shops",
  districtHint: "District",
  discovering: "Dukaan dhoondh raha hai...",
  discoverDesc: "Portal se data aa raha hai",

  stepBlocks: "Portal se blocks la raha hai...",
  stepDealers: "Dealers dhoondh raha hai...",
  stepCache: "Data cache kar raha hai...",
  stepReady: "Ready!",

  howItWorks: "Kaise Kaam Karta Hai?",
  howStep1Title: "FPS ID Daalo",
  howStep1Desc: "Bihar ka koi bhi FPS ID enter karein",
  howStep2Title: "Dashboard Dekho",
  howStep2Desc: "Vitran ka pura hisaab ek jagah",
  howStep3Title: "Report Banao",
  howStep3Desc: "List download ya WhatsApp pe share karein",

  footerDisclaimer: "Data from epos.bihar.gov.in · Not affiliated with the Government of Bihar · Your data stays on this phone",

  loading: "Loading...",
  dashboard: "Dashboard",
  pending: "Baaki",
  stock: "Stock",
  distributed: "Vitrit",
  total: "Total",
  search: "Search",
  page: "Page",
  noRecord: "Koi record nahi mila",
  allCollected: "Sabhi cards ko ration mil gaya!",
  dataFetchedAt: "Data liya gaya",
  nightlyRefresh: "Raat ko auto update hota hai",
  refresh: "Refresh",
  prevPage: "← Pehle",
  nextPage: "Aage →",
  pageLabel: "Page",
  downloadCsv: "⬇ CSV",
  uploadMaster: "Beneficiary List Upload Karein",
  saveBtn: "💾 Save Karein",
  savingBtn: "Saving...",
  notes: "Notes",
  yearLabel: "Year",
  monthLabel: "Month",
  uploading: "Uploading...",
  of: "mein se",
  recordsPage: "records · Page",

  totalCards: "Total Cards",
  vitranPct: "Vitran %",
  isMonth: "Is maah",
  subMilGaye: "Sub mil gaye ✓",
  baaki: "Baaki",
  portabilityReason: "Portability wajah",
  pendingCards: "Baaki Cards",
  portability: "Portability",
  portabilityNote: "Registered se zyada — portability cards shamil hain",
  staleWarning: "Data purana ho sakta hai — Refresh karein",

  staleCachedData: "Cached data ·",
  staleHPehleKa: "h pehle ka",
  vitranProgress: "Vitran progress",
  milaLabel: "mila",
  totalLabel: "total",
  pendingList: "Baaki Cards",
  cardsBaaki: "cards baaki",
  stockRegister: "Stock Register",
  stockDesc: "Gehu-chawal ka hisaab",
  portabilityWhyTitle: "% kyun? — Portability",
  portabilityPre: "Aapki dukaan par",
  extraCards: "extra cards",
  portabilityPost: "kisi doosri dukaan se aaye.",
  portabilityLine2: "Bihar PDS mein koi bhi card kisi bhi FPS se ration le sakta hai.",
  registeredColon: "Registered:",
  actualColon: "Actual:",
  registeredBadge: "🏪 Registered:",
  portabilityBadge: "🔄 Portability:",
  tabMila: "✅ Mila",
  tabBaaki: "⏳ Baaki",
  cardsAbhiTak: "cards abhi tak nahi aaye",
  registeredMeinSe: "registered mein se",
  aaChuke: "aa chuke hain",
  fullPendingList: "📋 Full Baaki Cards Dekho →",
  loadingData: "Portal se data la raha hai...",
  firstTimeSlow: "Pehli baar mein thoda time lagta hai",
  errorTitle: "Kuch galat hua",
  wapasJao: "Wapas Jao",

  dayWiseTitle: "📅 Din-vaar Vitran —",
  noDataMonth: "Is mahine ka data nahi mila",
  cardsLabel: "Cards",

  trendTitle: "📈 6 Mahine Ka Trend",
  noTrendData: "Koi data nahi mila",
  vitrit: "Vitrit",

  schemeSplit: "🥧 Scheme Split",

  cardSearch: "🔍 Card number search...",
  colHash: "#",
  colCardNumber: "Card Number",
  colDate: "Date",
  colScheme: "Scheme",

  pendingListNav: "📋 Baaki Cards",
  statTotal: "Total",
  statMila: "Mila",
  statBaaki: "Baaki",
  uploadMasterTitle: "Beneficiary Master List Upload Karein",
  uploadMasterDesc: "RC numbers ka CSV upload karo — tab individual pending cards dikhenge.\nColumns: rc_number, scheme (optional), member_name (optional)",
  csvUploadBtn: "📂 CSV Upload Karein",
  masterListUploaded: "Master list uploaded",
  updateCsv: "Update CSV",
  rcSearch: "🔍 RC number search...",
  pendingCardsMeta: "pending cards · Page",
  sabhi: "🎉 Sabhi cards ko ration mil gaya!",
  whatsappShareBtn: "📲 WhatsApp pe Share Karein",

  waPendingList: "Baaki Cards —",
  waTotal: "Total",
  waMila: "Mila",
  waBaaki: "Baaki",
  waBaakiCards20: "Baaki cards (pehle 20):",
  waMorePre: "... aur",
  waMorePost: "aur",
  waFrom: "_DealerHisab se_",

  stockRegisterNav: "🌾 Stock Register",
  gehuWheat: "Gehu (Wheat)",
  chawalRice: "Chawal (Rice)",
  predictionTitle: "📈 Next Month Prediction",
  predBasis: "maah ke average ke basis par (",
  predAvgCards: " avg cards vitrit)",
  gehuChahiye: "Gehu chahiye",
  chawalChahiye: "Chawal chahiye",
  quintals: "quintals",
  stockEntry: "— Stock Entry",
  wheatAllocatedField: "🌾 Wheat Allocated (kg)",
  wheatDistField: "🌾 Wheat Distributed (kg)",
  riceAllocatedField: "🍚 Rice Allocated (kg)",
  riceDistField: "🍚 Rice Distributed (kg)",
  wheatBalance: "Wheat balance",
  riceBalance: "Rice balance",
  notesOptional: "Notes (optional)",
  notesPlaceholder: "Koi notes...",
  allotted: "Allotted",
  vitritRow: "Vitrit",
  balanceRow: "Balance",

  whatsappShare: "WhatsApp pe Share Karein",
  monthPrediction: "Agle Mahine ka Andaza",
  wheatAllocated: "Gehu Allot (kg)",
  wheatDistributed: "Gehu Vitrit (kg)",
  riceAllocated: "Chawal Allot (kg)",
  riceDistributed: "Chawal Vitrit (kg)",
  balance: "Bacha hua",
  biharPdsBadge: "Bihar PDS",
  settingsTitle: "Settings",
  profileTitle: "Shop Profile",
}

export const TRANSLATIONS: Record<Lang, Strings> = { en: EN, hi: HI, hl: HL }
