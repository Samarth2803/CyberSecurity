<div align="center">

<img src="docs/assets/banner.svg" alt="CYBERGLASS — Cyber Threat Detection & Security Log Analyzer" width="100%" />

<br />
<br />

![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-%3E%3D0.110-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=080D1B)
![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?style=flat-square&logo=vite&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?style=flat-square&logo=sqlalchemy&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_%7C_SQLite-Fallback-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-2.15-69C8FF?style=flat-square)
![Pytest](https://img.shields.io/badge/Pytest-20_Unit_Tests-0A9EDC?style=flat-square&logo=pytest&logoColor=white)

<br />

**[Why This Project?](#why-this-project)** ·
**[Features](#key-features)** ·
**[Architecture](#architecture)** ·
**[Detection Rules](#detection-rules--codebase-metrics)** ·
**[Tech Stack](#tech-stack)** ·
**[Quick Start](#quick-start)** ·
**[API Reference](#api-reference)** ·
**[Testing](#testing--sample-walkthrough)**

</div>

---

## Why This Project?

**Problem:** Raw authentication logs arrive in inconsistent formats (CSV exports, pipe-delimited logs, unstructured syslog lines), making it slow and error-prone to spot brute-force bursts, credential stuffing, or high-rate probes manually—and heavy enterprise SIEMs are overkill for local labs, coursework, and rapid SOC prototyping.

**Solution:** **CYBERGLASS** delivers a self-contained, full-stack Security Operations Center (SOC) platform that runs out of the box with zero external infrastructure required:

- **Ingests mixed log formats** (`.txt`, `.log`, `.csv` up to 15 MB) with validation, invalid-row accounting, and optional automatic threat scanning on upload.
- **Correlates suspicious behavior** with 4 configurable sliding-window heuristic rules (`RULE-001`–`RULE-004`) and hour-bucket deduplication.
- **Streamlines analyst triage** with an interactive React 18 Liquid Glass console covering real-time posture indicators, alert lifecycle tracking, per-IP forensic timelines, and streaming CSV exports.
- **Starts anywhere** using PostgreSQL when available and gracefully falling back to local SQLite (`sqlite:///./cyberthreat.db`) if PostgreSQL is unreachable.

---

## Key Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>&#x1F6E1;&#xFE0F; Log Ingestion &amp; Threat Detection</h3>
      <ul>
        <li><strong>Multi-format parser</strong> (<code>log_parser.py</code>): parses CSV tables, pipe-delimited records, and unstructured/syslog lines via regex extractors (IPv4, timestamps, username, event type, status).</li>
        <li><strong>Real-time live detection</strong> (<code>live_stream.py</code>): Bearer-authenticated SSE stream (<code>GET /live/stream</code>), instant ingestion API (<code>POST /live/ingest</code>), and optional analyst-controlled traffic simulator.</li>
        <li><strong>Upload validation</strong>: enforces <code>.txt</code>, <code>.log</code>, and <code>.csv</code> extensions with a 15 MB limit and tracks valid vs. invalid rows per file.</li>
        <li><strong>Sliding-window engine</strong> (<code>threat_detector.py</code>): evaluates brute-force attacks, credential stuffing, repeated failures, and request bursts per source IP.</li>
        <li><strong>Alert deduplication</strong>: groups signatures by <code>(ip_address, threat_type, YYYY-MM-DD HH)</code> to prevent alert flooding on re-runs.</li>
        <li><strong>Live rule persistence</strong>: adjust brute-force, credential-stuffing, and high-rate thresholds and windows via <code>/settings/config</code> (persisted in <code>detection_configs</code>).</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>&#x1F4CA; SOC Dashboard &amp; Visual Telemetry</h3>
      <ul>
        <li><strong>Security posture banner</strong>: dynamic DEFCON indicator reflecting active high- or medium-severity alerts.</li>
        <li><strong>Interactive Recharts visualizations</strong>: area chart for failed vs. successful login activity over time and donut chart for threat distribution.</li>
        <li><strong>Top suspicious IPs</strong>: aggregates failure counts, targeted accounts, and associated threat types with deep links to Investigations.</li>
        <li><strong>Liquid Glass UI</strong>: 14 reusable glassmorphic components (incl. <code>Ctrl+K</code> Command Palette) styled via <code>liquidGlass.css</code> across 8 views with Midnight Glass / Deep Aurora Violet themes.</li>
        <li><strong>Infrastructure telemetry</strong>: live database dialect, connectivity, and row-count diagnostics inside Settings.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>&#x1F50D; Incident Triage &amp; IP Forensics</h3>
      <ul>
        <li><strong>Alert lifecycle &amp; bulk triage</strong>: filter by severity, status, threat type, or IP; update single alerts or batch-triage via <code>POST /alerts/bulk-status</code> across <code>OPEN</code>, <code>INVESTIGATING</code>, and <code>RESOLVED</code>.</li>
        <li><strong>IP containment blocklist</strong>: quarantine/unblock malicious IPs from Alerts or Investigations with persistent tracking in <code>blocked_ips</code> and instant <code>BLOCKED</code> badges across the console.</li>
        <li><strong>Risk scoring &amp; forensic dossier</strong>: transparent 0–100 IP risk score, chronological login timeline, targeted accounts, and persisted alert notes auto-escalating <code>OPEN</code> alerts to <code>INVESTIGATING</code>.</li>
        <li><strong>Quick target switching</strong>: jump directly from dashboard cards or alerts into <code>/investigations?ip=...</code>.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>&#x1F510; Auth, Auditability &amp; Reporting</h3>
      <ul>
        <li><strong>Strict JWT auth &amp; role safety</strong>: <code>bcrypt</code> hashing, HS256 JWT tokens, Login/Register gate, first-user <code>admin</code> assignment, and security headers middleware.</li>
        <li><strong>Audit trail &amp; log lifecycle</strong>: dedicated <strong>Audit &amp; Blocks</strong> view (<code>GET /settings/audit</code>) with category filtering, JSON export, and cascading log-file deletion (<code>DELETE /logs/files/{id}</code>).</li>
        <li><strong>JSON &amp; CSV reports</strong>: summary reports plus streaming CSV downloads (<code>security_alerts_report.csv</code> and <code>security_events_report.csv</code>).</li>
        <li><strong>Authenticated CSV exports</strong>: <code>downloadAlertsCsv</code> and <code>downloadEventsCsv</code> stream reports over Bearer-authenticated blob requests.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Architecture

```mermaid
flowchart LR
    Analyst["SOC Analyst<br/>Browser"]
    subgraph Frontend["Frontend — React 18 + Vite 6 (Port 5173)"]
        UI["9 SOC Views &amp; 14 Glass Components<br/>Recharts · React Router"]
        API["Axios Client<br/>api.js + JWT Interceptor"]
    end

    subgraph Backend["Backend — FastAPI + Uvicorn (Port 8000)"]
        Routes["9 Route Modules<br/>34 REST &amp; SSE Endpoints + /docs"]
        Auth["Auth &amp; Security<br/>bcrypt + HS256 JWT"]
        Parser["LogParser Service<br/>CSV · TXT · LOG (max 15 MB)"]
        Detector["ThreatDetector Engine<br/>4 Sliding-Window Rules"]
    end

    subgraph Storage["Persistence Layer — SQLAlchemy 2.0"]
        PG[("PostgreSQL<br/>Port 5432")]
        SQLite[("SQLite Fallback<br/>cyberthreat.db")]
    end

    Exports["Streaming CSV Exports<br/>Alerts &amp; Events Reports"]

    Analyst -->|HTTP| UI
    UI --> API
    API -->|REST / JSON / Multipart| Routes
    Routes --> Auth
    Routes --> Parser
    Parser --> Detector
    Routes --> Detector
    Routes --> PG
    Parser --> PG
    Detector --> PG
    PG -.->|Auto-fallback if unreachable| SQLite
    Routes --> Exports
    Exports -->|Download| Analyst
```

---

## Detection Rules & Codebase Metrics

> **Note:** CYBERGLASS currently implements a **deterministic sliding-window heuristic engine** (not trained ML models). The chart and table below reflect the exact default rules and thresholds defined in [`threat_detector.py`](CyberThreat-Detection/backend/app/services/threat_detector.py).

<p align="center">
  <img src="docs/assets/detection-rules.svg" alt="CYBERGLASS Sliding-Window Detection Rules & Thresholds" width="100%" />
</p>

| Rule ID | Threat Type | Severity | Default Trigger Threshold | Window | Configurable via `/settings/config` |
| --- | --- | --- | --- | --- | --- |
| `RULE-001` | `BRUTE_FORCE` | `HIGH` | `>= 5` failed `LOGIN` attempts from same IP | `5 min` | Yes (`2–50` attempts, `1–60` min) |
| `RULE-002` | `MULTIPLE_USERNAMES` | `MEDIUM` | `>= 3` distinct usernames from same IP | `10 min` | Yes (`2–20` users, `1–60` min) |
| `RULE-003` | `REPEATED_FAILURES` | `MEDIUM` | `3–4` failed `LOGIN` attempts (skipped if `RULE-001` fires) | `10 min` | Static heuristic |
| `RULE-004` | `HIGH_RATE_REQUESTS` | `LOW` | `> 15` security events from same IP | `60 sec` | Yes (`5–500` events, `10–600` sec) |

### Codebase Snapshot (Verified from Repository)

| Metric | Count | Source |
| --- | --- | --- |
| REST &amp; SSE endpoints | **34** | 9 router modules + `/` &amp; `/health` in `backend/app/` (incl. `/live/*`) |
| Detection rules | **4** | `RULE-001`–`RULE-004` in `services/threat_detector.py` |
| Relational database tables | **8** | `users`, `log_files`, `security_logs`, `alerts`, `alert_notes`, `audit_logs`, `detection_configs`, `blocked_ips` |
| Frontend pages (routes) | **10** | 9 dashboard views (incl. `LiveMonitor.jsx`) + `Login.jsx` auth gate |
| Reusable UI components | **14** | `frontend/src/components/*.jsx` (incl. `CommandPalette.jsx`) |
| Unit tests | **20 (20 passing)** | 5 parser, 4 detector, 7 system enhancements, 4 live detection |
| Sample CSV dataset rows | **11 events** | `sample_logs/sample_attacks.csv` (12 lines incl. header) |
| Max log upload size | **15 MB** | `MAX_FILE_SIZE` in `services/log_parser.py` |

---

## Tech Stack

| Layer | Package / Tool | Version Constraint | Purpose |
| --- | --- | --- | --- |
| **Backend API** | FastAPI | `>=0.110.0` | Async REST API & OpenAPI/Swagger UI |
| **ASGI Server** | Uvicorn (`[standard]`) | `>=0.28.0` | Local & reload server on port `8000` |
| **Validation** | Pydantic / `email-validator` | `>=2.6.0` / `>=2.0.0` | Request/response schema validation |
| **ORM & DB** | SQLAlchemy / `psycopg2-binary` | `>=2.0.28` / `>=2.9.9` | PostgreSQL ORM + SQLite fallback |
| **Data Processing** | Pandas | `>=2.2.0` | CSV log parsing & normalization |
| **Auth & Crypto** | `bcrypt` / `python-jose` / `passlib` | `>=4.0.0` / `>=3.3.0` / `>=1.7.4` | Password hashing & HS256 JWT tokens |
| **File Uploads & Env** | `python-multipart` / `python-dotenv` | `>=0.0.9` / `>=1.0.1` | Multipart upload parsing & `.env` loading |
| **Frontend Core** | React / React DOM | `^18.3.1` | Component-based SPA |
| **Build Tool** | Vite / `@vitejs/plugin-react` | `^6.1.0` / `^4.3.4` | Dev server (port `5173`) & bundler |
| **Routing & HTTP** | React Router DOM / Axios | `^7.18.5` / `^1.7.9` | Client-side routing & API client |
| **Charts & Icons** | Recharts / Lucide React | `^2.15.0` / `^0.475.0` | Area/donut/bar charts & UI icons |
| **Testing** | Pytest / HTTPX | `>=8.0.0` / `>=0.27.0` | Automated parser & detector unit tests |

---

## Project Structure

```text
CyberSecurity/
├── docs/
│   └── assets/
│       ├── banner.svg                   # Custom hero banner (1200×340)
│       └── detection-rules.svg          # Sliding-window rule & threshold chart
├── README.md                            # Repository overview (this file)
└── CyberThreat-Detection/
    ├── backend/
    │   ├── app/
    │   │   ├── main.py                  # FastAPI entrypoint, CORS, DB init & seeding
    │   │   ├── database.py              # PostgreSQL engine + SQLite fallback
    │   │   ├── models.py                # 6 SQLAlchemy ORM models
    │   │   ├── schemas.py               # Pydantic request/response schemas
    │   │   ├── auth.py                  # bcrypt hashing & JWT verification
    │   │   ├── routes/                  # auth, dashboard, logs, detection, alerts, reports, settings, blocklist
    │   │   └── services/                # log_parser.py, threat_detector.py
    │   ├── .env.example                 # Environment variable template
    │   └── requirements.txt             # Python dependencies
    ├── database/
    │   └── schema.sql                   # PostgreSQL DDL schema + indexes (8 tables)
    ├── frontend/
    │   ├── src/
    │   │   ├── components/              # 14 reusable glass UI components + Command Palette
    │   │   ├── context/                 # AuthContext, ToastContext
    │   │   ├── layouts/                 # MainLayout (sidebar, navbar, floating tab bar)
    │   │   ├── pages/                   # 8 views: Overview, SecurityLogs, ThreatDetection,
    │   │   │                            # Alerts, Investigations, Reports, AuditLog, Settings
    │   │   ├── services/api.js          # Axios client with JWT interceptor
    │   │   └── styles/liquidGlass.css   # Midnight glass design system tokens
    │   ├── index.html
    │   ├── package.json
    │   └── vite.config.js               # Vite config (port 5173, host: true)
    ├── sample_logs/
    │   └── sample_attacks.csv           # 11 synthetic login events for quick testing
    ├── tests/
    │   ├── test_log_parser.py           # 5 parser & validation unit tests
    │   ├── test_threat_detector.py      # 4 detection engine unit tests
    │   └── test_system_enhancements.py  # 6 API, blocklist, config, bulk & audit tests
    ├── run_soc.bat                      # Windows 1-click launcher (CMD)
    ├── run_soc.ps1                      # Windows 1-click launcher (PowerShell)
    ├── README.md                        # App-level setup notes
    └── .gitignore
```

---

## Quick Start

### Prerequisites

- **Python** 3.12+
- **Node.js** 18+ and **npm**
- **PostgreSQL** (optional — the backend automatically creates and falls back to `sqlite:///./cyberthreat.db` if PostgreSQL is unreachable)

### 1. Clone & Enter App Directory

```bash
git clone https://github.com/Samarth2803/CyberSecurity.git
cd CyberSecurity/CyberThreat-Detection
```

### 2. Backend Setup (Generates gitignored `venv/`, `.env`, and SQLite DB)

**Windows (PowerShell):**

```powershell
python -m venv backend\venv
.\backend\venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
# Edit backend\.env to set a strong JWT_SECRET_KEY (and PostgreSQL creds if used)
$env:PYTHONPATH="."
.\backend\venv\Scripts\uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

**macOS / Linux (Bash):**

```bash
python3 -m venv backend/venv
source backend/venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
# Edit backend/.env to set a strong JWT_SECRET_KEY (and PostgreSQL creds if used)
PYTHONPATH=. uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

- **Backend API:** `http://127.0.0.1:8000`
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- On startup, `init_db()` creates all 8 tables (using PostgreSQL if configured & reachable, otherwise SQLite `cyberthreat.db` in dev mode). Open the UI and use **Create Account** — the first registered account automatically receives the `admin` role, and subsequent public sign-ups receive the `analyst` role.

### 3. Frontend Setup (Second Terminal)

**Windows (PowerShell) / macOS / Linux (Bash):**

```bash
cd CyberThreat-Detection/frontend
npm install
npm run dev
```

- **Frontend App:** `http://localhost:5173`
- To point the UI to a custom backend URL, create a gitignored `frontend/.env` with `VITE_API_URL=<your-api-url>`.

> **Tip (Windows 1-Click Launch):** After installing `backend/venv` and `frontend/node_modules`, double-click [`run_soc.bat`](CyberThreat-Detection/run_soc.bat) or run `.\run_soc.ps1` from `CyberThreat-Detection/` to start both servers and open the dashboard.

---

## Environment Variables

Derived solely from [`CyberThreat-Detection/backend/.env.example`](CyberThreat-Detection/backend/.env.example) (no secret values included):

| Variable | Description | Default / Format |
| --- | --- | --- |
| `ENVIRONMENT` | Runtime mode (`development` or `production`) | `development` |
| `ALLOWED_ORIGINS` | Comma-separated CORS frontend origins (no `*` with credentials) | `http://localhost:5173,...` |
| `POSTGRES_USER` | PostgreSQL username | `postgres` |
| `POSTGRES_PASSWORD` | PostgreSQL password | *(set your local/prod password)* |
| `POSTGRES_HOST` | PostgreSQL host | `localhost` |
| `POSTGRES_PORT` | PostgreSQL port | `5432` |
| `POSTGRES_DB` | PostgreSQL database name | `cyberthreat_db` |
| `DATABASE_URL` | Full SQLAlchemy connection URI (overrides `POSTGRES_*`) | `postgresql://<user>:<password>@<host>:5432/<db>` |
| `ALLOW_SQLITE_FALLBACK` | Allow SQLite fallback if PostgreSQL is unreachable | `true` in dev, `false` in prod |
| `JWT_SECRET_KEY` | Signing secret for HS256 JWT tokens (**required in prod**, min 16 chars) | *(generate a strong random value)* |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT access token lifetime in minutes | `1440` |
| `SEED_DEMO_USER` | Optional startup account seeding (`true`/`false`) | `false` |
| `SEED_USER_NAME` / `EMAIL` / `PASSWORD` | Credentials used only when `SEED_DEMO_USER=true` | *(empty by default)* |
| `BACKEND_HOST` | FastAPI bind host | `127.0.0.1` |
| `BACKEND_PORT` | FastAPI bind port | `8000` |

**Frontend optional variable** (read by Vite via `import.meta.env`):
- `VITE_API_URL` — unified backend origin used by [`api.js`](CyberThreat-Detection/frontend/src/services/api.js) (defaults to `http://127.0.0.1:8000`).

---

## API Reference

All 34 endpoints are exposed by [`backend/app/main.py`](CyberThreat-Detection/backend/app/main.py) and documented interactively at `/docs`. All routes except `/`, `/health`, `/auth/login`, and `/auth/register` require a valid `Authorization: Bearer <token>` header.

<details>
<summary><strong>Live Detection &amp; Streaming (5 endpoints)</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/live/status` | Live event hub metrics, connected subscriber count, and simulator state |
| `GET` | `/live/stream` | Server-Sent Events (SSE) stream for real-time logs, alerts, and heartbeats |
| `POST` | `/live/ingest` | Ingest 1–200 real-time events, run detection immediately, and broadcast SSE updates |
| `POST` | `/live/simulator/start` | Start synthetic traffic simulator (`mixed`, `brute_force`, `credential_stuffing`, `high_rate`, `normal`) |
| `POST` | `/live/simulator/stop` | Stop the running traffic simulator |

</details>

<details>
<summary><strong>Health &amp; Authentication (5 endpoints)</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | System health check, version, and OpenAPI URLs |
| `GET` | `/health` | Lightweight health probe (`{"status": "ok"}`) |
| `POST` | `/auth/register` | Register a new user (first account gets `admin`, subsequent get `analyst`) |
| `POST` | `/auth/login` | Authenticate email/password and return HS256 JWT token |
| `GET` | `/auth/me` | Return the currently authenticated user profile |

</details>

<details>
<summary><strong>Dashboard Telemetry (3 endpoints)</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/dashboard/summary` | Totals (events, logins, suspicious IPs, alerts by severity), top suspicious IPs, and 6 recent alerts |
| `GET` | `/dashboard/activity` | Chronological login activity buckets (up to latest 30 points) |
| `GET` | `/dashboard/threat-distribution` | Alert counts grouped by `threat_type` and `severity` |

</details>

<details>
<summary><strong>Security Logs (5 endpoints)</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/logs/upload` | Multipart upload for `.txt`, `.log`, `.csv` (max 15 MB); query param `auto_detect=true` by default |
| `GET` | `/logs` | Filter logs by `ip_address`, `username`, `event_type`, `status`, `file_id`, `limit` (1–1000), `offset` |
| `GET` | `/logs/files/list` | List uploaded log file records |
| `DELETE` | `/logs/files/{file_id}` | Delete an uploaded log file and cascade-remove its events |
| `GET` | `/logs/{log_id}` | Fetch a single security log record by ID |

</details>

<details>
<summary><strong>Threat Detection &amp; Alerts (7 endpoints)</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/detection/run` | Run sliding-window detection rules (optional query param `file_id`) |
| `GET` | `/detection/results` | Engine status, DB counters, active thresholds, and dynamic rule definitions (`RULE-001`–`RULE-004`) |
| `GET` | `/alerts` | Filter alerts by `severity`, `status`, `threat_type`, `ip_address`, `limit` (1–500), `offset` |
| `POST` | `/alerts/bulk-status` | Bulk-update status for multiple alert IDs |
| `GET` | `/alerts/{alert_id}` | Retrieve full alert details with investigation notes |
| `PATCH` | `/alerts/{alert_id}/status` | Update status (`OPEN`, `INVESTIGATING`, `RESOLVED`) |
| `POST` | `/alerts/{alert_id}/notes` | Append analyst note (`201 Created`; moves `OPEN` alert to `INVESTIGATING`) |

</details>

<details>
<summary><strong>Reports, Settings, Audit &amp; Blocklist (9 endpoints)</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/reports/alerts` | Alerts summary JSON or downloadable CSV (`?format=csv`, filters: `severity`, `status`) |
| `GET` | `/reports/events` | Events summary JSON or downloadable CSV (`?format=csv`, filters: `ip_address`, `status`, `limit`) |
| `GET` | `/settings/config` | Persisted detection thresholds, engine status, and database mode |
| `POST` | `/settings/config` | Persist brute-force, credential-stuffing, and high-rate thresholds |
| `GET` | `/settings/status` | Database connectivity status, dialect, and row counts (incl. blocked IPs &amp; audit events) |
| `GET` | `/settings/audit` | Retrieve SOC audit trail events with `search`, `limit`, and `offset` |
| `GET` | `/blocklist` | List all quarantined / blocked IP addresses |
| `POST` | `/blocklist` | Block an IPv4/IPv6 address with reason (`201 Created`) |
| `DELETE` | `/blocklist/{ip_address}` | Remove an IP address from the containment blocklist |

</details>

<details>
<summary><strong>Sample Request Payloads</strong></summary>

**Update detection thresholds (`POST /settings/config`):**

```json
{
  "brute_force_threshold": 5,
  "brute_force_window_minutes": 5,
  "credential_stuffing_users": 3,
  "credential_stuffing_window_minutes": 10,
  "high_rate_threshold": 15,
  "high_rate_window_seconds": 60
}
```

**Upload a log file and auto-run detection (`POST /logs/upload`):**

```bash
curl -X POST "http://127.0.0.1:8000/logs/upload?auto_detect=true" \
  -F "file=@CyberThreat-Detection/sample_logs/sample_attacks.csv"
```

**Update an alert status (`PATCH /alerts/1/status`):**

```json
{
  "status": "INVESTIGATING"
}
```

</details>

---

## Testing & Sample Walkthrough

### Run Unit Tests

**Windows (PowerShell):**

```powershell
cd CyberThreat-Detection
$env:PYTHONPATH="."
.\backend\venv\Scripts\pytest tests -q
```

**macOS / Linux (Bash):**

```bash
cd CyberThreat-Detection
PYTHONPATH=. pytest tests -q
```

### Generate & Test Sample Logs

The repository ships with [`sample_attacks.csv`](CyberThreat-Detection/sample_logs/sample_attacks.csv) (11 synthetic login events triggering both a `BRUTE_FORCE` alert for `203.0.113.55` and a `MULTIPLE_USERNAMES` alert for `198.51.100.77`).

Because `*.log` files are gitignored by [`CyberThreat-Detection/.gitignore`](CyberThreat-Detection/.gitignore), you can optionally generate a local pipe-delimited `.log` file to test TXT/LOG parsing:

```text
2026-11-01 10:00:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:00:30 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:01:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:01:30 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:02:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:03:00 | 192.168.1.20 | username=sam   | event=LOGIN | status=SUCCESS
```

1. Open `http://localhost:5173` and go to **Security Logs**.
2. Upload [`sample_attacks.csv`](CyberThreat-Detection/sample_logs/sample_attacks.csv) (or your generated `.log` file).
3. Inspect alerts in **Alerts**, review per-IP timelines in **Investigations**, and export CSVs from **Reports**.

---

## Deployment

CYBERGLASS ships with production manifests for **Render + Vercel**, **Docker Compose**, and **GitHub Actions CI** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

### Option A: Render (Backend + Managed PostgreSQL) + Vercel (Frontend)
1. **Backend & DB (Render):** Import this repository as a Render Blueprint using [`render.yaml`](render.yaml). It provisions `cyberglass-db` (PostgreSQL) and `cyberglass-api` (Docker, health check `/health`, auto-generated `JWT_SECRET_KEY`, `ALLOW_SQLITE_FALLBACK=false`).
2. **Frontend (Vercel):** Import the repo with **Root Directory** set to `CyberThreat-Detection/frontend` (uses [`vercel.json`](CyberThreat-Detection/frontend/vercel.json) for SPA routing & security headers) and set `VITE_API_URL` to your Render backend URL.
3. **Connect CORS:** On Render, set `ALLOWED_ORIGINS` to your deployed Vercel origin (e.g. `https://your-app.vercel.app`) and redeploy.
4. Open the Vercel URL and click **Create Account** to register your initial `admin` account.

### Option B: Docker Compose (Self-Hosted)
```bash
cd CyberThreat-Detection
export JWT_SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
docker compose up --build -d
```
- Frontend (Nginx): `http://localhost:5173`
- Backend API (FastAPI): `http://localhost:8000` (health: `/health`)
- Database (PostgreSQL 16): persistent `pgdata` volume initialized from `database/schema.sql`.

---

## Documentation & License

- **Visual Assets:** [`docs/assets/banner.svg`](docs/assets/banner.svg) · [`docs/assets/detection-rules.svg`](docs/assets/detection-rules.svg)
- **Subproject Documentation:** [`CyberThreat-Detection/README.md`](CyberThreat-Detection/README.md)
- **Database Schema:** [`CyberThreat-Detection/database/schema.sql`](CyberThreat-Detection/database/schema.sql)
- **Author:** [Samarth2803](https://github.com/Samarth2803)
- **License:** No `LICENSE` file is currently included in this repository. All rights reserved by the author unless a license is added.
