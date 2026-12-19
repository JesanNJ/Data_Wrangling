# CivicPulse AI – Smart Community Problem Solver

Full-stack civic issue reporting, AI classification, duplicate detection, interactive mapping, and real-time municipal response platform built with **Next.js**, **Tailwind CSS**, **FastAPI**, and **PostgreSQL (Supabase)**.

## Project Structure

```text
lab_04/fullstack/
├── .env                    # Root environment config (Supabase PostgreSQL + Next.js)
├── .env.example            # Template environment file
├── supabase_schema.sql     # PostgreSQL / Supabase DDL schema
├── backend/
│   ├── app/
│   │   ├── core/           # Config, SQLAlchemy DB engine (Supabase Pooler aware), JWT auth
│   │   ├── models/         # Users, Issues, Upvotes, Comments, Timeline, Notifications
│   │   ├── routers/        # Auth, Issues, AI Triage, Analytics, Notifications, SSE Events
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   └── services/       # Scikit-Learn AI classifier, duplicate detector, SSE & storage
│   ├── tests/              # Pytest API integration test suite
│   ├── pytest.ini
│   └── requirements.txt
└── frontend/
    ├── .env.local          # Next.js public env vars
    ├── src/
    │   ├── app/            # Next.js App Router pages & Tailwind styles
    │   ├── components/     # CivicMap (Leaflet), ReportModal, DetailModal, Admin, Analytics
    │   ├── context/        # AuthContext + real-time SSE listener & toast notifications
    │   └── lib/            # Typed API client, badges, and TypeScript interfaces
    └── package.json
```

## 1. Configure Supabase PostgreSQL

1. Open your Supabase Dashboard → **Project Settings → Database → Connection string**.
2. Copy your **Transaction pooler** (port `6543`) or **Direct connection** (port `5432`) URI.
3. Update `lab_04/fullstack/.env`:
   ```env
   DATABASE_URL=postgresql+psycopg://postgres.[PROJECT-REF]:[YOUR-DB-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?sslmode=require
   SUPABASE_URL=https://[PROJECT-REF].supabase.co
   SUPABASE_ANON_KEY=[YOUR-SUPABASE-ANON-KEY]
   SUPABASE_SERVICE_ROLE_KEY=[YOUR-SUPABASE-SERVICE-ROLE-KEY]
   ```
4. *(Optional)* Run `supabase_schema.sql` in the Supabase SQL Editor, or let FastAPI auto-create all tables and seed initial sample records on first startup.

> **Local Dev Fallback:** If `DATABASE_URL` still contains `[PROJECT-REF]` placeholders and `ALLOW_SQLITE_FALLBACK=true`, the backend falls back to `civicpulse_local.db` so you can test locally immediately. Set `ALLOW_SQLITE_FALLBACK=false` in production.

## 2. Run the FastAPI Backend

```bash
cd lab_04/fullstack/backend
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Docs (Swagger UI): `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`
- Run tests:
  ```bash
  .venv/bin/python -m pytest -v
  ```

## 3. Run the Next.js Frontend

Requires **Node.js 18+** and **npm**:

```bash
cd lab_04/fullstack/frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Demo Credentials (Auto-seeded on empty DB)

- **Citizen Account:** `citizen@civicpulse.ai` / `Citizen123!`
- **Administrator Account:** `admin@civicpulse.ai` / `Admin123!`
- **Admin Registration Passcode:** `CIVIC-ADMIN-2026`
