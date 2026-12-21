/**
 * Bihar district code map.
 * FPS ID format: "1" + distCode(3 digits) + rest
 * Extract: fps_id.slice(1, 4)
 */
export const BIHAR_DISTRICTS: Record<string, string> = {
  "201": "Patna",
  "202": "Nalanda",
  "203": "Bhojpur",
  "204": "Buxar",
  "205": "Rohtas",
  "206": "Kaimur",
  "207": "Gaya",
  "208": "Jehanabad",
  "209": "Aurangabad",
  "210": "Nawada",
  "211": "Arwal",
  "212": "Saran",
  "213": "Siwan",
  "214": "Gopalganj",
  "215": "West Champaran",
  "216": "East Champaran",
  "217": "Muzaffarpur",
  "218": "Sitamarhi",
  "219": "Sheohar",
  "220": "Vaishali",
  "221": "Darbhanga",
  "222": "Madhubani",
  "223": "Khagaria",
  "224": "Samastipur",
  "225": "Begusarai",
  "226": "Munger",
  "227": "Lakhisarai",
  "228": "Sheikhpura",
  "229": "Jamui",
  "230": "Bhagalpur",
  "231": "Banka",
  "232": "Saharsa",
  "233": "Supaul",
  "234": "Madhepura",
  "235": "Purnea",
  "236": "Kishanganj",
  "237": "Araria",
  "238": "Katihar",
}

/** Returns district name for a Bihar FPS ID, or null if not parseable. */
export function getDistrictHint(fps_id: string): string | null {
  if (!fps_id || fps_id.length < 4 || fps_id[0] !== "1") return null
  const code = fps_id.slice(1, 4)
  return BIHAR_DISTRICTS[code] ?? null
}
