# Legacy versions (archived)

Kept for reference only; the current app is the Android app at the repository root.

- `web-app/` — first version: FastAPI server + single HTML page, password login, CSV/Excel upload. Tests: `cd web-app && pip install -r backend/requirements.txt && python -m pytest`.
- `server-v2/` — FastAPI backend for the Next.js dashboard, replaced by on-phone fetching. It has **no login**; don't expose it to the internet.
