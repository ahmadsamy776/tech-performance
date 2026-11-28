# 🚀 tech.performance — Enterprise Backend Engine (v1)

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.109%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![Pydantic](https://img.shields.io/badge/Pydantic-v2-E92063.svg)](https://docs.pydantic.dev/)
[![Security](https://img.shields.io/badge/Security-AES--256%20%7C%20PBKDF2-green.svg)](#-enterprise-security-specifications)
[![Database](https://img.shields.io/badge/Database-SQLite%20(WAL)%20%7C%20Supabase-orange.svg)](#-visual-database-access)

> 📖 **Looking for the Quick Server & Launch Guide? Check [HOW_TO_RUN.md](HOW_TO_RUN.md) for 1-click startup, public HTTPS link, and visual DB steps.**

An enterprise-grade, multi-tenant AI customer support and conversational commerce backend engineered specifically for the Egyptian business ecosystem (Pharmacies, Restaurants with Foodics POS, Gaming & Gift Card stores with InstaPay/Vodafone Cash, and Retail).

Built in **`D:\tech-performance-onboarding-v1-backend`** to plug directly into the frontend repository in **`D:\tech-performance-onboarding-v9`**.

---

## 📂 Project Structure & File Guide

Below is the complete architectural layout of the backend codebase:

```text
D:\tech-performance-onboarding-v1-backend\
│
├── .env                              # Active environment variables & secret keys
├── .env.example                      # Production-safe template of all environment variables
├── .gitignore                        # Git exclusion rules (ignores virtualenv, local DB, credentials)
├── requirements.txt                  # Strict Python dependency specifications
├── README.md                         # Project documentation and engineering manual
├── run.bat                           # 1-Click launcher script for Windows
├── test_api.py                       # Automated verification test suite (7 full integration tests)
│
├── .vscode/                          # Visual Studio Code workspace settings
│   └── settings.json                 # Automatic .venv interpreter selection and format-on-save
│
├── data/                             # Persistent data storage
│   ├── tech_performance.db          # SQLite database in WAL mode (openable in visual GUI)
│   └── uploads/                      # Secure directory for processed spreadsheets (.xlsx, .csv)
│
└── app/                              # Core Application Package
    ├── __init__.py                   # Package initializer
    ├── main.py                       # FastAPI application entry point, CORS, and lifecycle manager
    │
    ├── core/                         # Core Foundation & Security Modules
    │   ├── __init__.py
    │   ├── config.py                 # Pydantic Settings, environment loader, and path constants
    │   └── security.py               # PBKDF2 hashing, AES-256 Fernet, JWT tokens, and Rate Limiting
    │
    ├── db/                           # Data Access Layer
    │   ├── __init__.py
    │   └── database.py               # Parameterized database queries, migrations, and tenant isolation
    │
    ├── services/                     # Business Logic & External Integrations
    │   ├── __init__.py
    │   ├── ai_agent.py               # Multi-tenant Gemini 2.5 Flash agent with Egyptian retail engine
    │   ├── excel_parser.py           # Robust parser for Arabic/English inventory spreadsheets (.xlsx, .csv)
    │   └── order_tracker.py          # Auto-order capture for Egyptian phone numbers (010, 011, 012, 015)
    │
    ├── routers/                      # REST API Endpoints (Controllers)
    │   ├── __init__.py
    │   ├── auth.py                   # User registration, authentication, JWT issuance, and RBAC
    │   ├── onboarding.py             # Tenant creation, business category setup, and starter seeding
    │   ├── inventory.py              # Inventory retrieval, stock availability toggle, and spreadsheet upload
    │   ├── chat.py                   # Real-time customer chat, AI processing, and conversation logs
    │   └── admin.py                  # Super Admin platform overview, MRR metrics, and captured orders
    │
    └── static/                       # Static Web Assets
        └── js/
            └── widget.js             # Embeddable floating chat widget served directly by the backend
```

---

## 🔒 Enterprise Security Specifications

This backend implements multi-layered security controls to protect merchant and customer data:

| Security Vector | Implementation Detail |
|---|---|
| **Password Hashing** | **PBKDF2-HMAC-SHA256** with **120,000 hashing rounds** and a cryptographically secure 16-byte random salt per user. Prevents rainbow table attacks. |
| **Sensitive Data Encryption** | **AES-256 (Fernet Symmetric Encryption)** is applied to all sensitive stored credentials (e.g., third-party POS API keys, access tokens) before saving to disk. |
| **SQL Injection Prevention** | **100% Parameterized Queries (`?`)** across all SQLite and PostgreSQL interactions. User input is never concatenated directly into SQL queries. |
| **Multi-Tenant Isolation** | Strict row-level tenant boundary. Every single inventory, order, and conversation record is isolated and queried strictly with `WHERE tenant_id = ?`. |
| **Authentication & RBAC** | Cryptographically signed **JWT tokens (HS256)** with timestamps and automatic expiration. Separation of roles: `super_admin` vs. `client`. |
| **Brute-Force Defense** | **Thread-safe in-memory sliding window rate limiter** applied to authentication and chat endpoints (HTTP 429 upon threshold breach). |
| **Input Sanitization** | **Pydantic v2** models enforce strict schema validation, type checking, and boundary constraints on all incoming requests. |

---

## 🗄️ Visual Database Access

You can inspect, query, and edit the live database visually in two ways:

### Option A: Local Visual GUI inside Visual Studio Code (Zero Setup)
The local database is stored at:  
`data/tech_performance.db`

1. Open **Visual Studio Code**.
2. Go to the **Extensions Marketplace** (`Ctrl+Shift+X`) and install:
   - **SQLite Viewer** (by Florian Klampfer) or **Database Client**.
3. Right-click on `data/tech_performance.db` in the VS Code file tree and choose:  
   **Open with SQLite Viewer**.
4. A visual table inspector opens instantly inside VS Code, allowing you to view and filter:
   - `users`: Hashed passwords, roles (`super_admin` / `client`), and creation dates.
   - `tenants`: Registered businesses, categories, and bundle plans.
   - `inventory`: Product names, prices, stock statuses, categories, and substitutes.
   - `orders`: Captured customer orders, phone numbers, and addresses.
   - `chat_logs`: Customer queries and AI bot responses.

*(Alternatively, open `data/tech_performance.db` using the free [DB Browser for SQLite](https://sqlitebrowser.org/)).*

### Option B: Cloud Database via Supabase Web Dashboard
If you prefer a cloud-hosted web interface:
1. Create a free project on [Supabase](https://supabase.com).
2. Copy your **Project URL** and **Anon API Key**.
3. Paste them into your `.env` file:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_KEY=your-anon-key
   ```
4. Access and manage your data from the Supabase web dashboard anytime.

---

## 🚀 How to Run & Test (Step-by-Step)

### 1. Launch with 1-Click (Windows)
Double-click the batch file:
```cmd
run.bat
```
This automatically verifies the virtual environment, loads `.env`, and starts the Uvicorn server with hot-reload enabled.

### 2. Launch via Visual Studio Code Terminal
Open VS Code in `D:\tech-performance-onboarding-v1-backend`, open a Terminal (`Ctrl+\``), and run:
```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

Server output:
```text
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Started reloader process using WatchFiles
INFO:     Application startup complete.
```

### 3. Interactive Swagger API Documentation
Once running, open your browser to:
- **Base API:** [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **Interactive Swagger Docs:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **Alternative ReDoc:** [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)

You can execute live requests, test endpoints, and inspect payloads directly from Swagger UI.

---

## 🧪 Automated Verification Test Suite

A comprehensive automated test suite is included in `test_api.py`. It runs 7 end-to-end integration tests:

```powershell
.\.venv\Scripts\python.exe test_api.py
```

### Test Suite Coverage:
1. **Root & Healthcheck:** Confirms server availability and CORS headers.
2. **Authentication Flow:** Tests super admin login and client registration with salted password hashing.
3. **Onboarding Setup:** Creates a tenant profile and seeds realistic sector inventory.
4. **Inventory Management:** Retrieves catalog items and verifies stock toggling (`in_stock` ↔ `out_of_stock`).
5. **Spreadsheet Ingestion:** Generates an Excel workbook dynamically and verifies upload and header parsing.
6. **Multi-Tenant AI Chat & Order Capture:**
   - Tests out-of-stock substitute suggestion in Egyptian Arabic.
   - Tests in-stock product confirmation and price quoting.
   - Tests automated order capture when customer enters an Egyptian mobile number (`01012345678`).
7. **Super Admin Dashboard:** Confirms tenant count, MRR calculation, and captured orders list.

Expected Result:
```text
🎉 ALL TESTS PASSED! Backend is 100% verified and production ready!
```

---

## 📡 REST API Endpoint Specifications

These endpoints strictly match the frontend contracts in `D:\tech-performance-onboarding-v9`:

| Endpoint | Method | Access | Description |
|---|---|---|---|
| `/api/auth/register` | `POST` | Public | Register new merchant (`email`, `password`). Admin emails receive `super_admin`. |
| `/api/auth/login` | `POST` | Public | Authenticate user, verify salted hash, issue JWT token. Protected by rate limiting. |
| `/api/auth/me` | `GET` | Bearer Token | Return authenticated user profile and associated tenant data. |
| `/api/onboarding/setup` | `POST` | Bearer Token | Configure business name, industry category, bundle, and seed starter inventory. |
| `/api/inventory` | `GET` | Bearer Token | List all catalog items strictly scoped to the requesting tenant. |
| `/api/inventory/upload` | `POST` | Bearer Token | Upload Excel (.xlsx) or CSV spreadsheet to update stock and substitutes. |
| `/api/inventory/toggle` | `POST` | Bearer Token | Toggle item availability between `in_stock` and `out_of_stock`. |
| `/api/chat` | `POST` | Public / Widget | Multi-tenant AI conversational assistant with automatic Egyptian phone capture. |
| `/api/chat/history` | `GET` | Bearer Token | Retrieve conversation logs for tenant audit and customer service reviews. |
| `/api/admin/overview` | `GET` | Super Admin | Platform metrics: total tenants, message volumes, and estimated MRR. |
| `/api/admin/orders` | `GET` | Authenticated | List captured customer orders (Admins see all; merchants see their own). |
| `/api/admin/stats` | `GET` | Authenticated | Weekly & monthly sales, message statistics, and top customer inquiries. |
| `/static/js/widget.js` | `GET` | Public | Serves the standalone embeddable chat widget script. |

---

## 👥 Default Platform Credentials

Seed accounts automatically provisioned on initial database creation:

- **Super Admin Account:**
  - **Email:** `admin@tech.performance`
  - **Password:** `Admin@123456`
  - **Role:** `super_admin` (Full administrative platform access)

---

## 🔗 Connecting with Frontend (`tech-performance-onboarding-v9`)

To switch the frontend from demo simulation mode to live backend mode:

1. Open `D:\tech-performance-onboarding-v9\frontend\static\js\onboarding.js` and set:
   ```javascript
   const DEMO_MODE = false;
   ```
2. Open `D:\tech-performance-onboarding-v9\frontend\static\js\dashboard.js` and set:
   ```javascript
   const DEMO_MODE = false;
   ```
3. Open `D:\tech-performance-onboarding-v9\frontend\static\js\admin.js` and set:
   ```javascript
   const DEMO_MODE = false;
   ```

Both systems will communicate seamlessly over `http://localhost:8000`.
