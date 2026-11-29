# ChaloGhoomne — Mini Travel & Visa CRM

A full-stack travel agency storefront and operations CRM engineered for **ChaloGhoomne**, unifying public package discovery, an AI Travel & Visa Concierge chatbot, and enquiry capture (`/`) with a real-time operations workspace (`/dashboard`) for lead pipeline management, scheduled follow-up queues, Dubai & international visa compliance tracking, repeat bookings with partial INR payment ledgers, and server-side **Gemini 3.8 Flash** sales intelligence.

---

## Key Capabilities & Feature Checklist

- [x] **Public Travel & Visa Storefront (`/`)**
  - Editorial hero showcasing ChaloGhoomne's travel atelier ([`hero-travel-atelier.png`](./public/images/hero-travel-atelier.png)) alongside an interactive 5-document `VisaDocumentFolder` preview (`src/components/ui/icon-folder.tsx`).
  - 6 curated Domestic & International tour packages (`Dubai`, `Bali`, `Europe`, `Kashmir`, `Kerala`, `Ladakh`) loaded from PostgreSQL with INR pricing, inclusions, itinerary highlights, and visa SLA metadata.
  - Frictionless enquiry intake (`POST /api/public/enquiries`) capturing `TOUR_PACKAGE`, `VISA_ONLY`, and `VISA_AND_PACKAGE` enquiries—atomically creating a `Lead`, an optional draft `VisaApplication` for visa requests, and a `CrmEvent` broadcast.
- [x] **Real-Time Admin Operations Workspace (`/dashboard`)**
  - **Command Dashboard (`/dashboard`):** Parallel SQL-aggregated KPIs for lead conversion funnel, confirmed vs. pending INR revenue, overdue/today follow-ups, visa SLA / `<48h` alerts, 7-day activity bars (`BarsCard`), readiness `Gauge`, and live `CrmEvent` activity ticker.
  - **Lead Lifecycle Pipeline (`/dashboard/leads`):** Drag-and-drop Kanban + Table views (`NEW_ENQUIRY` → `CONTACTED` → `QUOTED` → `NEGOTIATING` → `BOOKED` / `LOST`), search/source filters, and slide-over `LeadIntelligenceDrawer`.
  - **Follow-Up Action Queue (`/dashboard/followups`):** Time-bucketed execution (`overdue`, `today`, `upcoming`, `completed`) across `WHATSAPP`, `CALL`, `EMAIL`, and `MEETING` channels.
  - **Dubai & Global Visa Desk (`/dashboard/visas`):** Interactive `VisaDocumentFolder` cycling document statuses (`MISSING` → `RECEIVED` → `VERIFIED`), 3–4 working days Dubai SLA tracking, upfront visa fee switch (`feePaidInAdvance`), Okay-to-Board (`otbRequired` / `otbCleared`) flags, `<48h` pre-travel correction window alerts (`correctionInformedAt`), and `BLACKLIST_HOLD` escalation handling.
  - **Bookings & Repeat Trips Ledger (`/dashboard/bookings`):** Supports repeat trips (`Lead 1 → N Booking`) and partial INR payments (`PENDING` → `PARTIAL` → `PAID` / `REFUNDED`), automatically advancing converted leads to `BOOKED`.
  - **Travel & Visa AI Concierge Chatbot (`POST /api/public/chat`):** Interactive floating assistant (`src/components/landing/LandingChatWidget.tsx`) grounded in live PostgreSQL packages and ChaloGhoomne visa policies, strictly domain-restricted to travel, tours, visas, and enquiries (refuses off-topic & jailbreak requests) with 1-click package pre-fill into the enquiry builder.
  - **Packages & Team Admin (`/dashboard/packages`, `/dashboard/team`, `/dashboard/settings`):** Live catalog management, role-guarded `SUPER_ADMIN`/`ADMIN` team provisioning (`GET/POST/PATCH /api/admin/users`) hidden from `AGENT` (Visa Executive) sidebars with instant SSE role/permission syncing, and system health diagnostics (`GET /api/health`).
  - **Zero-Delay Multi-Tab & Multi-Session Sync:** 3-tier propagation combining browser `BroadcastChannel("chaloghoomne-crm")`, in-process Node `EventEmitter` push, and a PostgreSQL `CrmEvent` SSE cursor stream (`GET /api/events/stream`).
- [x] **Gemini 3.8 Flash AI Co-Pilot & API Key Protection (Server-Only)**
  - **Model & Resilient Fallback (`src/lib/ai/gemini.ts`):** Defaults to `gemini-3.8-flash` (overridable via `GEMINI_MODEL`) with automatic fallback (`gemini-3.7-flash` -> `gemini-3.5-flash` -> `gemini-3.1-flash-lite`) if an upstream preview endpoint returns transient `503`/`429`.
  - **Structured Lead Intelligence Summary (`POST /api/ai/lead-summary`):** Strict JSON schema (`temperature`, `intentScore`, `travelerProfile`, `keyRequirements`, `visaReadiness`, `risksOrBlockers`, `recommendedNextAction`) cached in PostgreSQL via SHA-256 `aiSummaryHash`.
  - **DB-Grounded WhatsApp Reply Studio (`POST /api/ai/whatsapp-reply`):** Anchors replies to authoritative `TourPackage`, `VisaApplication`, and `Booking` records across 8 intents and 4 tones, generates `https://wa.me/...` deep links, and logs every call in `AiInteractionLog`.
  - **Rate Limiting, Sandboxing & Key Protection:** `GEMINI_API_KEY` stays strictly server-side in `.env` (never exposed to `NEXT_PUBLIC_*`, client bundles, or error payloads), protected by multi-tier sliding-window rate limits (`10/min` & `40/hr` per IP + `120/min` global cap on `/api/public/chat`; `20/min` per user + `30/min` per IP on `/api/ai/*`), 16 KB payload caps, Zod validation, `<visitor_question>` / `<customer_data>` prompt-injection sandboxing, and graceful `503 AI_NOT_CONFIGURED` fallback when unconfigured.
- [x] **Hardened Auth & First-Run Bootstrap (`/login`, `/setup`)**
  - Next.js 16 `src/proxy.ts` edge-fast cookie guard on `/dashboard/:path*` paired with full server JWT + `isActive` DB verification in `src/app/dashboard/layout.tsx` and `requireAdminSession()`.
  - `POST /api/auth/bootstrap` creates `SUPER_ADMIN` when `userCount === 0`, then locks with `403 SETUP_LOCKED` unless a valid `ADMIN_INVITE_CODE` is supplied.
  - `crypto.scryptSync` + `crypto.timingSafeEqual`, `jose` HS256 `HttpOnly` JWT (`cg_session`), `zod` v4 validation, and sliding-window rate limiting.
- [x] **Fernly-Inspired UI System**
  - Light & Dark modes plus 4 live accent palettes (`emerald` `#1d7347`, `ocean` `#1f4fa8`, `teal` `#0f766e`, `ember` `#b1491d`) built on Tailwind CSS v4 CSS variables and `Motion`.

---

## Tech Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Framework** | **Next.js 16** (App Router, `src/proxy.ts`, TypeScript `strict: true`) | Unified SSR storefront, `/dashboard/*` workspace, and `/api/*` route handlers with zero CORS overhead and strict server-secret boundaries. |
| **UI & Motion** | **React 19**, **Tailwind CSS v4** (`@tailwindcss/postcss`), **Motion**, **Lucide React** | Editorial Fernly token system (`src/app/globals.css`) and tactile `VisaDocumentFolder` interactions. |
| **Database & ORM** | **PostgreSQL 18** + **Prisma 6** (`@prisma/client` / `prisma`) | Relational integrity across leads, visas, repeat bookings, and `$transaction` atomic writes with monotonic `CrmEvent` sequence IDs. |
| **AI Engine** | **Gemini 3.8 Flash** (`+ 3.7 / 3.5 / 3.1-flash-lite` fallback) via **`@google/genai`** | Fast structured JSON extraction, grounded WhatsApp copy, and domain-restricted landing chatbot executed exclusively on the server (`src/lib/ai/gemini.ts`). |
| **Security & Validation** | **`jose`** (HS256 JWT), Node **`crypto`** (`scryptSync`, `timingSafeEqual`, `sha256`), **`zod` v4** | Native standard-library cryptography (zero C++ native build friction) paired with strict runtime schema validation. |
| **Real-Time Sync** | **SSE** (`GET /api/events/stream`) + **Node `EventEmitter`** + **`BroadcastChannel`** | Serverless-compatible live updates without external WebSocket brokers. |

---

## Local Demo Sign-In Credentials

> [!NOTE]
> The credentials below are **local development / evaluation demo accounts** seeded by [`prisma/seed.ts`](./prisma/seed.ts). Change or disable seeded accounts before deploying to a production environment with real customer data.

| Role | Email | Password | Intended Access |
| :--- | :--- | :--- | :--- |
| **Super Admin** (Demo Admin) | `admin@chaloghoomne.com` | `ChaloAdmin@2026` | Full CRM, team creation (`/dashboard/team`), package management, AI & visa desk |
| **Visa Executive** (`AGENT`) | `visa@chaloghoomne.com` | `ChaloVisa@2026` | Day-to-day lead, follow-up, booking, and visa processing operations |

The `/login` screen (`src/app/login/page.tsx`) also includes a **Demo Admin Sign-In** button (`POST /api/auth/login` with `{ demo: true }`) targeting the seeded local `admin@chaloghoomne.com` account while exercising real `jose` `HttpOnly` JWT issuance.

---

## Secret Hygiene Notice

> [!CAUTION]
> **Never commit `.env`, `.env.*`, or real credentials to Git.**
>
> - [`.gitignore`](./.gitignore) blocks `.env` and `.env.*` while preserving [`!.env.example`](./.env.example) as a safe placeholder template.
> - Real PostgreSQL passwords, `JWT_SECRET` values, `GEMINI_API_KEY`, `ADMIN_INVITE_CODE`, and bank account numbers must **never** appear in source code, seed files, or documentation.
> - Run `git status --short` and `git check-ignore -v .env` before committing to confirm `.env` remains untracked.

---

## Local Setup Steps

### 1. Prerequisites

- **Node.js** `20+` (LTS recommended) and **npm**
- **PostgreSQL 18** running locally on port `5432`
- *(Optional)* A **Gemini API key** from Google AI Studio if testing AI Lead Summaries and WhatsApp Reply Studio

### 2. Provision PostgreSQL Database

Create the `chaloghoomne_crm` database in your local PostgreSQL 18 cluster:

```powershell
psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE chaloghoomne_crm;"
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and populate your local database password and a random `JWT_SECRET`:

```powershell
Copy-Item .env.example .env
```

Reference [`.env.example`](./.env.example):

```dotenv
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/chaloghoomne_crm"
JWT_SECRET="replace-with-at-least-32-random-characters"
GEMINI_API_KEY=""
ADMIN_INVITE_CODE=""
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Generate a cryptographically strong 64-character hex `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 4. Install Dependencies, Migrate Schema & Seed Data

```powershell
npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
```

### 5. Run the Development Server

```powershell
npm run dev
```

Open:
- **Public Storefront:** [http://localhost:3000](http://localhost:3000)
- **Admin Sign-In & Setup:** [http://localhost:3000/login](http://localhost:3000/login) · [http://localhost:3000/setup](http://localhost:3000/setup)
- **Admin CRM Workspace:** [http://localhost:3000/dashboard](http://localhost:3000/dashboard)

---

## Verification Commands

Run these checks locally before committing or deploying:

```powershell
# 1. Prisma schema & migration status
npx prisma validate
npx prisma migrate status

# 2. Strict TypeScript check
npm run typecheck

# 3. ESLint (Next.js Core Web Vitals + TypeScript rules)
npm run lint

# 4. Production Next.js build
npm run build

# 5. End-to-end automated verification script (unit + live HTTP CRUD/auth/SSE/AI)
npx tsx --env-file=.env tests/verify.ts

# 6. Secret hygiene check (must NOT list .env)
git status --short
git check-ignore -v .env
```

---

## Architecture & Engineering Documentation Index

| Document | Focus | What You Will Learn |
| :--- | :--- | :--- |
| **[01 — Architecture & Why](./documents/01-architecture-and-why.md)** | System topology & architectural tradeoffs | Why unified Next.js 16 App Router (`src/proxy.ts`) beats a split Express/FastAPI stack here, 3-tier SSE + `EventEmitter` + `CrmEvent` cursor + `BroadcastChannel` sync, exact repo tree, and Mermaid architecture diagram. |
| **[02 — Database Schema & Workflow](./documents/02-database-schema-and-workflow.md)** | PostgreSQL 18 + Prisma 6 domain modeling | Complete Mermaid ER diagram, rationale for all 8 models & 14 enums, Dubai 3–4d SLA / OTB / `<48h` correction / `BLACKLIST_HOLD` visa logic, repeat-trip & partial INR bookings, indexing, and `$transaction` patterns. |
| **[03 — Backend API & Security](./documents/03-backend-api-and-security.md)** | `/api/*` contracts & defense-in-depth | Complete endpoint catalog (`/api/public/*`, `/api/auth/*`, `/api/admin/users`, `/api/dashboard/stats`, `/api/events/stream`, CRM CRUD, `/api/ai/*`), Admin Creation Policy, `scrypt` + `timingSafeEqual`, `jose` JWT (`cg_session`), `zod` v4, and sliding-window rate limiting. |
| **[04 — AI Integration & Prompts](./documents/04-ai-integration-and-prompts.md)** | Gemini 3.8 Flash engineering & safety | Server-only `src/lib/ai/gemini.ts`, structured JSON `AiLeadSummary` + SHA-256 `computeLeadContextHash` cache invalidation, DB-grounded WhatsApp Reply Studio, domain-restricted `/api/public/chat`, rate limits, `<customer_data>` sandboxing, and `503` handling. |
| **[05 — UI/UX & Deployment](./documents/05-ui-ux-and-deployment.md)** | Fernly design system & production rollout | Light/Dark + 4-accent theme engine (`src/app/globals.css`), Cold-Hero/Icon-Folder storefront UX, `/dashboard/*` workspace views, zero-delay Landing-to-Admin sync, secret hygiene pre-commit checklist, and Vercel + Neon/Supabase live deployment guide. |
