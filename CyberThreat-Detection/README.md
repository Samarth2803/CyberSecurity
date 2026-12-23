# CYBERGLASS — AI-Powered Cyber Threat Detection & Security Log Analyzer
### *iOS 26 Liquid Glass Security Operations Center (SOC) Platform*

CYBERGLASS is an enterprise-grade AI and heuristic cyber threat detection system and interactive security log analyzer. Built with a FastAPI/PostgreSQL backend and a redesigned **Apple iOS 26 Liquid Glass** frontend, it delivers real-time detection of brute-force attacks, credential stuffing, anomalous request frequencies, and incident triage workflows.

---

## 1. Key Features

- **Liquid Glass SOC Dashboard**: Real-time KPI telemetry (Total Events, Failed Logins, Active Threats, Resolved Incidents), interactive Recharts area timelines, and donut threat distribution.
- **Log Ingestion Engine**: Drag-and-drop ingestion of `.TXT`, `.LOG`, and `.CSV` security records with field extraction, schema validation, and database batch indexing.
- **Sliding-Window Threat Detector**:
  - **Rule 1 (Brute-Force Attack — HIGH Severity)**: Detects $\ge 5$ consecutive failed login attempts from the same source IP address within a 5-minute sliding window.
  - **Rule 2 (Credential Stuffing / User Enumeration — MEDIUM Severity)**: Detects $\ge 3$ distinct target usernames accessed from a single IP within a 10-minute window.
  - **Rule 3 (Repeated Failed Logins — MEDIUM Severity)**: Detects repeated failures below brute-force threshold.
  - **Rule 4 (High Request Rate Anomaly — LOW Severity)**: Detects volumetric spikes ($> 15$ requests/minute).
- **Incident Dossier & Investigation Workspace**: Deep-dive IP investigation with forensic event timeline visualization, targeted user lists, and analyst case notes.
- **Alerts Management**: Lifecycle tracking (`OPEN` $\to$ `INVESTIGATING` $\to$ `RESOLVED`), status switching, and analyst notes.
- **Reports & Exporting**: One-click streaming CSV exports for both alerts and indexed security events.
- **Tunable Settings**: Dynamic reconfiguration of brute-force thresholds and sliding windows through the backend API.

---

## 2. Technology Stack

### Frontend
- **Framework**: React 18, Vite 6
- **Styling**: Apple iOS 26 Liquid Glass Design System, CSS Variables, Translucent Frosted Glass (`backdrop-filter: blur(20px)`), Ambient Ambient Glow Orbs
- **Data Visualization**: Recharts (Dynamic Area Charts, Donut Distribution, Bar Charts)
- **Icons**: Lucide React
- **HTTP Client**: Axios (configured with interceptors and base URL)

### Backend
- **Framework**: Python 3.12+ / FastAPI
- **ORM & Database**: SQLAlchemy 2.0, PostgreSQL with `psycopg2-binary` (with auto-resilient fallback for local dev)
- **Validation**: Pydantic v2
- **Data Processing**: Pandas, Python Regular Expressions
- **Security & Auth**: Direct `bcrypt` password hashing, `python-jose` JWT tokens

---

## 3. Project Directory Structure

```text
CyberThreat-Detection/
│
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI entrypoint, CORS, and routing
│   │   ├── database.py                # PostgreSQL connection & engine handling
│   │   ├── models.py                  # SQLAlchemy ORM models (6 tables)
│   │   ├── schemas.py                 # Pydantic request/response schemas
│   │   ├── auth.py                    # Bcrypt hashing & JWT token verification
│   │   ├── routes/
│   │   │   ├── auth_routes.py         # Register, Login, Me endpoints
│   │   │   ├── dashboard.py           # SOC metrics, timeline activity, threat distribution
│   │   │   ├── logs.py                # Log upload, parsing, and query endpoints
│   │   │   ├── detection.py           # Threat analysis execution & rule definitions
│   │   │   ├── alerts.py              # Alert triage, status updates & notes
│   │   │   ├── reports.py             # Analytics reports & direct CSV downloads
│   │   │   └── settings.py            # Threshold configuration & system telemetry
│   │   └── services/
│   │       ├── log_parser.py          # TXT/CSV parsing and regex extraction
│   │       └── threat_detector.py     # Sliding-window brute-force and heuristic rules
│   ├── requirements.txt
│   ├── .env.example
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── components/                # GlassBadge, GlassButton, GlassCard, GlassDrawer,
│   │   │                              # GlassModal, GlassNavbar, GlassSearch, GlassSidebar,
│   │   │                              # GlassStatCard, GlassTable, FloatingTabBar, etc.
│   │   ├── context/                   # AuthContext, ToastContext
│   │   ├── layouts/                   # MainLayout (ambient orbs, desktop & mobile nav)
│   │   ├── pages/
│   │   │   ├── Overview.jsx           # SOC Dashboard
│   │   │   ├── SecurityLogs.jsx       # Log upload and event viewer
│   │   │   ├── ThreatDetection.jsx    # Detection control center
│   │   │   ├── Alerts.jsx             # Alert management & forensic drawer
│   │   │   ├── Investigations.jsx     # IP investigation dossier & event timeline
│   │   │   ├── Reports.jsx            # Analytics & CSV exports
│   │   │   └── Settings.jsx           # System configuration
│   │   ├── services/
│   │   │   └── api.js                 # Axios API service
│   │   ├── styles/
│   │   │   └── liquidGlass.css        # iOS 26 Liquid Glass CSS design system
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── .env
│
├── sample_logs/
│   ├── security.log                   # Synthetic sample TXT format
│   └── sample_attacks.csv             # Synthetic sample CSV format
│
├── database/
│   └── schema.sql                     # PostgreSQL schema definitions
├── tests/
│   ├── test_log_parser.py             # Log parsing unit tests
│   └── test_threat_detector.py        # Brute-force & heuristic detection unit tests
├── .gitignore
└── README.md
```

---

## 4. Quick 1-Click Launch & Installation (Windows)

### 🚀 Fastest Launch (1-Click Run)
To launch the entire platform (FastAPI Backend + React Vite Frontend + Browser) simultaneously:

- **Option A (File Explorer)**: Double-click [`run_soc.bat`](file:///F:/Projects/CyberSecurity/CyberThreat-Detection/run_soc.bat)
- **Option B (PowerShell)**:
  ```powershell
  cd f:\Projects\CyberSecurity\CyberThreat-Detection
  .\run_soc.ps1
  ```

---

### Manual Step-by-Step Setup

#### Step 1: Clone or Navigate to the Workspace
```powershell
cd f:\Projects\CyberSecurity\CyberThreat-Detection
```

---

#### Step 2: Backend Setup

1. **Create and Activate Virtual Environment**:
   ```powershell
   python -m venv backend\venv
   .\backend\venv\Scripts\Activate.ps1
   ```

2. **Install Backend Dependencies**:
   ```powershell
   pip install -r backend\requirements.txt
   ```

3. **Configure Environment Variables**:
   Create or verify `backend\.env`:
   ```env
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=postgres
   POSTGRES_HOST=localhost
   POSTGRES_PORT=5432
   POSTGRES_DB=cyberthreat_db
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/cyberthreat_db
   JWT_SECRET_KEY=cyberthreat-detection-super-secret-key-soc-2026-production
   ```
   > **Note**: If PostgreSQL is not currently running locally, the database layer automatically connects to a local SQLite database (`sqlite:///./cyberthreat.db`), enabling zero-friction development and immediate testing!

4. **Run Unit Tests**:
   ```powershell
   $env:PYTHONPATH="."
   .\backend\venv\Scripts\pytest tests
   ```

5. **Start the FastAPI Backend**:
   ```powershell
   $env:PYTHONPATH="."
   .\backend\venv\Scripts\uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
   - **Backend API URL**: `http://127.0.0.1:8000`
   - **Interactive API Docs (Swagger UI)**: `http://127.0.0.1:8000/docs`

---

### Step 3: Frontend Setup

Open a **second PowerShell window**:

1. **Navigate to the Frontend Directory**:
   ```powershell
   cd f:\Projects\CyberSecurity\CyberThreat-Detection\frontend
   ```

2. **Install Node.js Packages**:
   ```powershell
   npm install
   ```

3. **Start the React + Vite Development Server**:
   ```powershell
   npm run dev
   ```
   - **Frontend Application URL**: `http://localhost:5173`

---

## 5. Walkthrough & Demo Testing

1. **Open Frontend**: Navigate to `http://localhost:5173` in your browser.
2. **Ingest Sample Logs**:
   - Go to **Security Logs** in the sidebar.
   - Click **"Load Sample Log"** or upload `sample_logs\security.log`.
   - Click **"Upload & Ingest Logs"**.
   - Notice the toast confirmation and total valid/invalid record metrics.
3. **Run Threat Analysis**:
   - Go to **Threat Detection** page.
   - Click the prominent **"Run Threat Analysis"** button.
   - The engine evaluates sliding windows:
     - Detects **6 consecutive failed logins** from IP `192.168.1.10` within 2.5 minutes $\to$ Generates **HIGH** severity **Brute-Force Attack Alert**.
     - Detects **4 distinct usernames** from IP `10.0.0.99` $\to$ Generates **MEDIUM** severity **Credential Stuffing Alert**.
4. **Triage Alerts**:
   - Go to **Alerts** page.
   - Click **Review** on the High-severity Brute-Force alert.
   - Change status from `OPEN` to `INVESTIGATING` or `RESOLVED`.
   - Add an analyst note (e.g. *"Firewall rule issued to drop inbound traffic from 192.168.1.10"*).
5. **Inspect IP Dossier**:
   - Go to **Investigations** page.
   - Review the chronological event timeline showing failed attempts in red and successful logins in green.
6. **Export Reports**:
   - Go to **Reports** page.
   - Click **"Export Alerts CSV"** or **"Export Security Logs CSV"** to download CSV exports directly from FastAPI.

---

## 6. Pre-seeded Credentials

- **Email**: `analyst@soc.local`
- **Password**: `Analyst@2026`
- **Role**: `analyst`
