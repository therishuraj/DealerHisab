# Ration Dealer Check

A private web app for authorised monitoring of Bihar PDS (ration) collection data from the SMART-PDS portal (epos.bihar.gov.in).

> **NOTICE: This tool is for authorised monitoring and audit use only. Unauthorised access is prohibited.**

---

## Quick Start

```bash
# 1. Copy and edit environment file
cp .env.example .env
# Edit APP_PASSWORD and SECRET_KEY

# 2. Start with Docker Compose
docker compose up -d

# 3. Open http://localhost:8000 and log in with APP_PASSWORD

# 4. Load sample data (optional — lets you try the app immediately)
docker compose exec app python scripts/load_sample_data.py
```

Then on the **Setup page**, configure:
- District: KHAGARIA (ID: 04)
- Block: PARBATTA (ID: 0401)
- Target Dealer: 96 (DEMO DEALER)

---

## Running Locally (without Docker)

```bash
# Install dependencies
cd backend
pip install -r requirements.txt

# Set environment variables
export APP_PASSWORD=demo123
export SECRET_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")
export DATA_DIR=./ration_data

# Start server
uvicorn app.main:app --reload --port 8000
```

Then open http://localhost:8000.

To load sample data:
```bash
cd backend
python ../scripts/load_sample_data.py
```

---

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `APP_PASSWORD` | Yes | `changeme` | The single login password |
| `SECRET_KEY` | Yes | *(insecure default)* | Session signing key — set a random 32+ char string |
| `DATA_DIR` | No | `~/ration_data` | SQLite database directory (use a persistent path) |
| `LOG_LEVEL` | No | `INFO` | Logging level |

Generate a secure `SECRET_KEY`:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

---

## Running Tests

```bash
cd backend
pip install -r requirements.txt
cd ..
python -m pytest tests/ -v
```

Expected output: all tests pass. Tests cover:
- A/B/C business logic (edge cases, duplicates, card formatting)
- File upload parsing (CSV, XLSX, XML, bad columns)
- Authentication (password check, session tokens, rate limiting)

---

## Features

### Data Acquisition
- **Portal fetch (automatic):** Calls Bihar SMART-PDS API endpoints directly with rate limiting (1 req/s), caching, and retry backoff. Falls back to Playwright (headless Chrome) if direct API fails.
- **Manual upload:** Accept CSV, Excel (.xlsx/.xls), and XML. Auto-detects columns; shows mapping UI if detection fails.

### Business Logic
Given a **target dealer**, a **block**, a **current month**, and a **lookback period** (default 3 months):
- **List A** = Unique cardholders who collected from the target dealer in the lookback months
- **List B** = A minus anyone who already collected from the target dealer this month
- **List C** = B minus anyone who collected from any other dealer in the same block this month

Download A, B, or C as CSV or Excel. View a "why excluded" annotation for every row.

### Security
- Single-password login via secure HTTP-only session cookie
- Brute-force rate limiting: 10 attempts per 5 minutes per IP
- No personal data in logs
- All endpoints require authentication

---

## Portal Authentication

The Bihar SMART-PDS portal (epos.bihar.gov.in) requires captcha/OTP login. The app **cannot bypass this**.

**To use the portal fetch feature:**
1. Open https://epos.bihar.gov.in in your browser
2. Log in (solve captcha/OTP manually)
3. Open DevTools → Application → Cookies → `epos.bihar.gov.in`
4. Copy the session cookie value
5. Paste it in the **Setup page → Portal Session Cookie** box

The app will use this cookie for subsequent API calls. Session tokens typically expire in 30–60 minutes.

If the portal API changes (different endpoints/parameters), see `docs/portal_api.md` for the reverse-engineering notes and update `backend/app/services/fetcher.py`.

---

## Deployment

### Render

1. Connect your repo in Render.
2. Create a **Web Service**, Runtime: Docker.
3. Add a **Persistent Disk**, mount at `/data`.
4. Set environment variables:
   - `APP_PASSWORD` → your password
   - `SECRET_KEY` → random 32+ chars
   - `DATA_DIR` → `/data`
5. Health check path: `/healthz`
6. Deploy.

### Railway

1. Create a new project, **Deploy from GitHub repo**.
2. Railway auto-detects the Dockerfile.
3. Add environment variables (same as Render).
4. Add a **Volume**, mount at `/data`, set `DATA_DIR=/data`.
5. Deploy.

Start command (if manual): `python -m uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT`

### VPS with Docker Compose

```bash
# On the server
git clone <your-repo> ration-dealer
cd ration-dealer
cp .env.example .env
# Edit .env with real values

docker compose up -d

# Optional: Nginx reverse proxy
# Proxy http://localhost:8000 to your domain
# Add TLS with Certbot
```

For automatic startup on reboot:
```bash
sudo systemctl enable docker
# docker compose up -d is included in the above
```

---

## Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, lifespan, routing
│   │   ├── config.py        # Settings (pydantic-settings)
│   │   ├── database.py      # SQLAlchemy engine + session
│   │   ├── models.py        # DB models (Transaction, FetchJob, etc.)
│   │   ├── schemas.py       # Pydantic schemas + card normalisation
│   │   ├── auth.py          # Session auth + rate limiting
│   │   ├── jobs.py          # Background fetch job queue
│   │   ├── routers/         # FastAPI routers (auth, portal, upload, check, settings)
│   │   └── services/
│   │       ├── fetcher.py   # Portal API fetcher + Playwright fallback
│   │       ├── checker.py   # A/B/C logic (pandas)
│   │       └── parser.py    # File upload parser (CSV/XLSX/XML)
│   └── requirements.txt
├── frontend/
│   └── index.html           # Single-page UI (vanilla HTML/JS)
├── tests/
│   ├── conftest.py          # Fixtures and setup
│   ├── test_checker.py      # A/B/C logic tests
│   ├── test_parser.py       # Upload parsing tests
│   ├── test_auth.py         # Auth tests
│   ├── generate_fixtures.py # Generate sample files for tests
│   └── fixtures/            # Generated test files
├── scripts/
│   └── load_sample_data.py  # Load 250 cardholders / 120 dealers fake data
├── docs/
│   └── portal_api.md        # Portal API reverse-engineering notes
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Troubleshooting

**"No districts returned from portal"**
→ The portal likely requires a session cookie. Log in at epos.bihar.gov.in and paste your session cookie on the Setup page.

**"No data found for this block"**
→ Upload a CSV/Excel export from the portal, or use Fetch Data after adding a session cookie.

**"Too many login attempts"**
→ Wait 5 minutes, then try again.

**Docker: port 8000 already in use**
→ Change the port in `docker-compose.yml`: `"8080:8000"` and open http://localhost:8080.

**Tests fail: ModuleNotFoundError**
→ Make sure you're running pytest from the project root: `cd /path/to/project && python -m pytest tests/ -v`

---

## Assumptions

1. **No HAR file provided.** Portal API endpoints are inferred from common Bihar PDS portal patterns. The fetcher may need updating once the real endpoints are confirmed. See `docs/portal_api.md`.
2. **Single user.** Only one password is supported. Multi-user auth is out of scope.
3. **Card number normalisation:** spaces stripped, uppercased. `BH 04 01 0001` and `BH04010001` are the same card. Integer card numbers are stored as strings.
4. **"Block" = the administrative block** containing all dealers for C-list exclusion. This must be set correctly on the Setup page.
5. **Data retention** defaults to 180 days. Adjust in Settings.
6. **Playwright is optional.** Install with `pip install playwright && playwright install chromium` for browser fallback. If not installed, portal fetch uses only the HTTP API.

---

## What Was Verified

- [x] All unit tests pass (checker, parser, auth)
- [x] Sample data loads and app starts
- [x] Upload flow (CSV, XLSX, XML)
- [x] A/B/C check logic with edge cases
- [x] Export to CSV and Excel
- [x] Session auth with brute-force protection
- [x] Docker image builds and health check passes (`/healthz`)

## What Was NOT Verified (requires live portal access)

- [ ] Actual Bihar SMART-PDS API endpoints (documented as inferred — may differ)
- [ ] Portal session cookie format
- [ ] Playwright login flow with real captcha
- [ ] Live data fetch with real credentials
