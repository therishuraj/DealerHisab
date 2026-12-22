# Bihar SMART-PDS Portal API — Confirmed Endpoints

Base URL: `http://epos.bihar.gov.in/Epos_Spring`

No authentication required. All POST endpoints take JSON body.
Portal is **geo-restricted** — DB-heavy endpoints require an Indian IP.
Simple GETs (currentYear, getDistrict) work from any IP.

---

## ID Mapping

| App field      | Portal field | Example          | Notes                              |
|----------------|-------------|------------------|------------------------------------|
| `district_id`  | `distCode`  | `"223"`          | 3-digit string                     |
| `block_id`     | `afsoCode`  | `"01328"`        | 5-digit AFSO office code           |
| `dealer_id`    | `fpsId`     | `"122300000001"` | 12-digit internal FPS ID           |
| `month`        | `month`     | `11`             | Integer (1-12), not padded         |
| `year`         | `year`      | `2026`           | Integer                            |

---

## Confirmed Working Endpoints

### GET /Common/currentYear
```
Returns: 2026
Works from any IP.
```

### GET /Common/getDistrict
```
Params: dist_code=""
Returns: HTML <option value='223'>KHAGARIA</option> ...
Works from any IP.
```

### POST /api/DetailedTrans/office  ✅ Confirmed
Returns blocks (AFSO offices) for a district.

**Request:**
```json
{
  "distCode": "223",
  "date": "2026-11-01",
  "month": 11,
  "year": 2026
}
```

**Response field names:**
```json
{
  "date": "2026-11-29",
  "data": [{
    "dist_name": "Khagaria",
    "afso_name_en": "Alauli",
    "afso_code": "01322",
    "total_cards": 65245,
    "avail_cards": 54840,
    "avail_trans": 55569
  }]
}
```

---

### POST /api/DetailedTrans/fps  ✅ Confirmed
Returns all FPS dealers for a district+block.

**Request:**
```json
{
  "distCode": "223",
  "afsoCode": "01328",
  "date": "2026-11-30",
  "month": 11,
  "year": 2026
}
```

**Response field names:**
```json
{
  "date": "2026-11-29",
  "data": [{
    "dist_code": "223",
    "afso_code": "01328",
    "dist_name": "Khagaria",
    "afso_name_en": "Parbatta",
    "del_name": "DEMO DEALER",
    "fps_id": "122300000001",
    "total_cards": 243,
    "avail_cards": 351,
    "avail_trans": 360,
    "avail_port_cards": 228,
    "total_availed": 144.44,
    "port_trans_per": 93.83
  }]
}
```

Key fields:
- `fps_id` → use as `fpsId` in Rc request
- `del_name` → dealer name
- `total_cards` → total registered beneficiary cards for this FPS (use for pending calc)
- `avail_cards` → cards that have collected this month
- `avail_trans` → total transactions this month

---

### POST /api/DetailedTrans/Rc  ✅ Confirmed
Every transaction (receipt) of an FPS in a month.

**Request** (the ePoS site sends today's date for the current month; the app does the same, and the month's last day for older months):
```json
{ "date": "2026-12-21", "distCode": "223", "afsoCode": "01328", "fpsId": "122300000001" }
```

**Response** (made-up values):
```json
{
  "status": 200,
  "header": "Transaction Details for FPS 122300000001 / Demo / Demo in December'2026",
  "data": [{
    "txn_id": "NIC00000000000120261212125556731PDSBR4",
    "existing_rc_number": "100000000002",
    "trans_status": "F",
    "scheme_short_name": "PHH", "scheme_id": 31,
    "receipt_id": "R125556", "amount": 0,
    "port_check": "122300000077",
    "trans_time": 2140, "auth_time": 1511,
    "login_time": "2026-12-12",
    "commodities": [{"qty": 12.0, "name": "wheat"}, {"qty": 0.0, "name": "rice"}]
  }]
}
```
- **Card numbers changed in December 2026**: from 20 or 24 digits to 12, for every card. No field links old and new, so months before and after can't be compared card by card (`sameNumbering` in `lib/logic.ts`).
- One row per **transaction**, not per card. A card that came twice (e.g. wheat one day, rice another) has two rows. Seen in a capture: 311 rows = 310 cards. The app keeps one Mila row per card with all its transactions.
- `txn_id` holds the time: the 17 digits before `PDSBR` are `yyyyMMddHHmmssSSS`.
- `trans_status`: `F` = finger, `I` = iris.
- `port_check`: `"Self"` or a shop ID (the card's home shop). Not used to drop cards from Baaki.
- `{"status": 204}` means no data.

The `/fps` list rows also carry the shop's own numbers, used to cross-check: `total_cards`, `avail_cards` (cards that collected), `avail_trans` (transactions), `avail_port_cards`, `avail_port_trans` (portability).

### GET /captcha/captcha-image?t=<ms>  ✅ Confirmed
`{"image": "<base64 JPEG>", "salt": "<uuid>"}`. No cookie; the answer is tied to the salt. **The dealer types the answer; the app never reads the captcha.**

### POST /sdms/SRC_Trans_Int  ✅ Confirmed (needs captcha)
`{"month": "12", "year": "2026", "src_no": "<RC>", "captcha": "<typed>", "salt": "<salt>"}` →
`respcode` (200 = ok), `respmsg`, `beneficaryMemberList[]` (member_name_en, member_age, gender_type_gt_type_id, mob_no, uid "seeded", kyc_uid, active, fps_id),
`benficaryEntitlementList[]` (comm_name_eng, unit_type, allocation_qty, bal_quantity_entitled = ration still left),
`benficaryAuthenticationsList[]`, `benficaryTransList[]` (avail_date, commoditylist[].allot_qty).

### POST /fps/getfpsStockregisterwithcaptcha  ✅ Confirmed (needs captcha)
`{"fps_id": "...", "month": "12", "year": "2026", "captcha": "...", "salt": "..."}` → one row per commodity:
`commNameEn` (Wheat, Rice, Fortified Parboiled Rice, …), `commMeasureUnit` (Kg), `allottedQty`, `ob`, `receivedQty`, `issuedQty`, `cb` (closing balance), `refreshTime`.
`scheme_id` is null: stock is **not** split by PHH/AAY. One rice type can be negative, so the app adds all rice types for "rice left".

### Not used
- `/api/fps/entitlement` — never seen in a capture; the app no longer calls it. Registered cards come from `total_cards`.

---

## Example Test (distCode=223, Parbatta block, DEMO DEALER FPS)

```python
import httpx

BASE = "http://epos.bihar.gov.in/Epos_Spring"
H = {"Content-Type": "application/json", "User-Agent": "Mozilla/5.0",
     "Origin": "http://epos.bihar.gov.in"}

# Get all dealers in Parbatta block for November 2026
r = httpx.post(BASE + "/api/DetailedTrans/fps",
    json={"distCode": "223", "afsoCode": "01328",
          "date": "2026-11-30", "month": 11, "year": 2026},
    headers=H, timeout=20)
dealers = r.json()["data"]  # 117 dealers

# Get transactions for DEMO DEALER
r = httpx.post(BASE + "/api/DetailedTrans/Rc",
    json={"distCode": "223", "afsoCode": "01328",
          "fpsId": "122300000001", "date": "2026-11-30"},
    headers=H, timeout=30)
transactions = r.json()["data"]  # 368 records
```
