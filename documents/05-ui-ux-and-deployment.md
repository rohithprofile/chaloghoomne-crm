# 05 — UI/UX Design System, Real-Time Workflow & Deployment Guide

This document explains **why** ChaloGhoomne adapts the **21st.dev Fernly Design System** and **Cold-Hero / Icon-Folder** storefront UX, **how** the Light/Dark + 4-Accent theme engine and zero-delay Landing-to-Admin sync operate, and **what** procedures protect secrets on GitHub and deploy cleanly to **Vercel + Neon/Supabase**.

---

## 1. Design System: 21st.dev Fernly Adaptation & Theme Engine

### Why Fernly Editorial Minimalism for a Travel & Visa CRM?

Operations teams working 8+ hours across lead pipelines, WhatsApp replies, and urgent Dubai visa cutoffs benefit from high-contrast editorial minimalism rather than noisy SaaS gradients:

| Design Principle | Implementation in ChaloGhoomne |
| :--- | :--- |
| **Warm Atelier Surfaces** | Layered neutral tokens in `src/app/globals.css`: light canvas (`#e9ebe9`), panel (`#f5f6f5`), card (`#fdfdfc`), ink (`#121714`), hairline `1px` borders (`--fy-line`), and dark mode equivalents (`.fy-root.fy-dark`). |
| **Financial & SLA Precision** | Currency formatting (`formatInr` via `Intl.NumberFormat("en-IN")`), `CountUp` animated KPIs, `Digit` focus timers, and `<48h` cutoff pills use `.fy-nums` / `tabular-nums` alignment. |
| **Purposeful `Motion` & Zero Emojis** | Built with `motion/react` (respecting `prefers-reduced-motion`) and standardized `lucide-react` icons (`strokeWidth={1.75}`)—zero raw Unicode emojis in UI chrome. |
| **Interactive Icon-Folder Metaphor** | `VisaDocumentFolder` (`src/components/ui/icon-folder.tsx`) renders a spring-animated pocket folder fanning out the 5 visa pack cards (`Passport`, `Photo`, `Flight & Hotel`, `Bank/ITR`, `NOC/Business`), used interactively both as a hero showcase on `/` and as a live status-cycling control (`MISSING` → `RECEIVED` → `VERIFIED`) inside `/dashboard/visas`. |

### Light / Dark Mode + 4-Accent Theme Engine

Configured in `src/app/globals.css` (`@theme inline`) and managed by `CrmShell` (`src/components/crm/CrmShell.tsx` + `src/components/crm/crm-format.ts`) via `localStorage` (`cg-crm-theme`, `cg-crm-accent`) + `useSyncExternalStore`:

| Accent Key | Hex (`--fy-a`) | Visual Identity |
| :--- | :--- | :--- |
| `emerald` *(default)* | `#1d7347` | ChaloGhoomne Forest Emerald |
| `ocean` | `#1f4fa8` | Aviation & Global Ocean |
| `teal` | `#0f766e` | Coastal Concierge Teal |
| `ember` | `#b1491d` | Desert Terracotta Ember |

Changing `--fy-a` automatically recomputes the full `--fy-100`..`--fy-950` tonal scale and semantic `.fy-success` chips via CSS `color-mix(in srgb, var(--fy-a) ...)` with zero component CSS rewrites.

---

## 2. Storefront UX & Admin Workspace Architecture

### 2.1 Public Storefront (`/` — `src/app/page.tsx` & `src/components/landing/*`)

1. **Sticky Glass Header (`LandingHeader.tsx`):** `ChaloLogo`, smooth-scroll anchors (`#visa-desk`, `#packages`, `#policies`, `#enquire`), Light/Dark toggle (`ThemeToggleButton.tsx`), adaptive **Open Admin CRM** (`/dashboard`) or **Admin Portal** (`/login`) link, and primary `Magnetic` CTA.
2. **Cold Hero & Visa Pack Showcase (`LandingHero.tsx`):** `RiseTitle` headline, floating live status pills (Dubai 3–4d SLA, 48h correction shield, Gemini AI sync), [`hero-travel-atelier.png`](../public/images/hero-travel-atelier.png) showcase card, and interactive 5-document `VisaDocumentFolder`.
3. **Tour Packages Bento Showcase (`PackageShowcase.tsx`):** `Seg`-filtered (`All` / `International` / `Domestic`) cards powered by PostgreSQL `TourPackage` rows using local images (`pkg-dubai.png`, `pkg-bali.png`, `pkg-europe.png`, `pkg-kashmir.png`, `pkg-kerala.png`, `pkg-ladakh.png`), INR pricing, visa SLA pills, and **Select Package to Enquire** smooth scroll.
4. **Live Enquiry Builder (`EnquiryBuilder.tsx`):** Submits `POST /api/public/enquiries`, triggers `broadcastLocalSync()`, and displays generated reference codes (`CG-LD-...` and `CG-VS-...` when applicable).
5. **Visa Compliance & Operations Strip (`PolicyComplianceStrip.tsx`):** Displays ChaloGhoomne's 6 core visa policies (Dubai 3–4 working days SLA, advance fee policy, document authenticity, random blacklist checks, 48h pre-travel correction window, OTB exclusion) and Shahpur Jat New Delhi desk details (`b2b@chaloghoomne.com` / `+91 95555 35252`) without any bank account numbers.

### 2.2 Admin CRM Workspace (`/dashboard/*` — `src/components/crm/*` & `src/app/dashboard/*`)

- **Workspace Shell (`CrmShell.tsx`):** Desktop sidebar with `layoutId` active rail + Swirl Visa SLA Focus Card (`fy-hero fy-swirl`), top search bar, Live SSE status pill, notification tray populated from `recentEvents`, mobile bottom `TabBar` + More drawer, and slide-up real-time event toast banner.
- **Command Dashboard (`/dashboard`):** 5 KPI `Card`s (`CountUp` + `ArrowUpRight` links), 7-day `BarsCard`, completion `Gauge`, Urgent Reminders & `<48h` Cutoff Watchlist, Live `CrmEvent` Stream, and Interactive SLA Focus Timer (`Digit`).
- **Leads Pipeline (`/dashboard/leads` & `LeadIntelligenceDrawer.tsx`):** Drag-and-drop Kanban + Table views + slide-over drawer featuring SHA-256 cached **AI Lead Summary**, **DB-Grounded WhatsApp Reply Studio** (8 intents, 4 tones, `wa.me` launch), inline follow-up logger, and quick Visa/Booking conversions.
- **Follow-Up Queue (`/dashboard/followups`):** `Seg` buckets (`overdue`, `today`, `upcoming`, `completed`, `all`) with `.fy-agenda`/`.fy-evt` color stripes, outcome capture, and rescheduling.
- **Visa Desk (`/dashboard/visas`):** Filter chips (`All`, `Documents Pending`, `48h Correction Risk`, `Blacklist Hold`, `OTB Pending`, `Approved`), interactive `VisaDocumentFolder` cycling `MISSING → RECEIVED → VERIFIED`, Advance Fee Paid `Switch`, OTB toggles, `<48h` alert + **Mark Informed Now**, and `BLACKLIST_HOLD` remarks editor.
- **Bookings, Packages, Team & Settings (`/dashboard/bookings`, `/packages`, `/team`, `/settings`):** Repeat-trip & partial INR ledger, catalog CRUD, `SUPER_ADMIN`/`ADMIN` team management, 4-Accent appearance `Radios`, and `/api/health` diagnostics.

---

## 3. Landing-to-Admin Zero-Delay Real-Time Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Visitor as Public Visitor (Tab 1: /)
    participant API as POST /api/public/enquiries
    participant PG as PostgreSQL 18 ($transaction)
    participant Bus as bus.ts EventEmitter
    participant BC as BroadcastChannel('chaloghoomne-crm')
    participant SSE as GET /api/events/stream
    actor Advisor as Travel Advisor (Tab 2 / Remote: /dashboard)

    Visitor->>API: Submit Enquiry (Name, Phone, InquiryType, Package)
    API->>API: Rate-limit (10/15m) + Zod publicEnquirySchema
    API->>PG: Atomic $transaction:<br/>1. Lead.create (CG-LD-...)<br/>2. Draft VisaApplication.create (if VISA_ONLY / VISA_AND_PACKAGE)<br/>3. publishCrmEvent(LEAD, CREATED) -> id #N
    PG-->>API: Commit succeeds (#N)
    API->>Bus: emitRealtimeEvent(#N)
    API-->>Visitor: 201 Created { lead, visa, event: #N }

    par Same-Browser Instant Path (<5ms)
        Visitor->>BC: broadcastLocalSync({ entity: "LEAD", id: #N })
        BC-->>Advisor: Immediate silent refresh + toast
    and In-Process Push & Cross-Instance SSE Path
        Bus-->>SSE: Instant push (<10ms) OR 1000ms PG cursor catch-up
        SSE-->>Advisor: event: crm-event (id: #N)
    end

    Advisor->>Advisor: Deduplicate via seenIdsRef (#N), refresh KPIs & Leads table
```

---

## 4. GitHub Secret Hygiene Pre-Commit Checklist

### Verified [`.gitignore`](../.gitignore) Rules

```gitignore
.env
.env.*
!.env.example
node_modules/
.next/
out/
build/
*.tsbuildinfo
*.log
coverage/
venv/
.DS_Store
```

### Pre-Commit Verification Commands

```powershell
# 1. Confirm .env is ignored and NOT staged/untracked
git status --short
git check-ignore -v .env

# 2. Scan repository files for leaked keys, DB passwords, or bank numbers
git grep -E "AIza[0-9A-Za-z_-]{20,}|postgresql://postgres:[^Y]|JWT_SECRET=\"[a-f0-9]{16,}|BEGIN (RSA|EC|OPENSSH) PRIVATE KEY"
```

- [ ] `.env` does **not** appear in `git status --short`.
- [ ] `.env.example` contains **only** placeholders (`YOUR_PASSWORD`, `replace-with-at-least-32-random-characters`).
- [ ] Zero real PostgreSQL passwords, `JWT_SECRET` tokens, `GEMINI_API_KEY` values, or bank account numbers appear anywhere in `prisma/seed.ts`, `src/`, `README.md`, or `documents/*.md`.

---

## 5. Live Deployment Guide (Vercel + Neon / Supabase)

### Step 1: Provision Managed PostgreSQL (Neon or Supabase)

1. Provision a PostgreSQL database on **Neon** or **Supabase**.
2. Capture `DATABASE_URL` (`?sslmode=require`; if using Supabase transaction pooler on port `6543`, use direct port `5432` when executing Prisma migrations).

### Step 2: Deploy Schema Migrations

```powershell
npx prisma generate
npx prisma migrate deploy
```

> [!IMPORTANT]
> **Production Bootstrap Security:** On a fresh production database, keep the `User` table empty (skip `prisma db seed` with public demo credentials), set `ADMIN_INVITE_CODE` in Vercel, and visit `/setup` to create your private `SUPER_ADMIN` via `POST /api/auth/bootstrap`.

### Step 3: Configure Vercel Environment Variables

| Variable | Required | Guidance |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | Production PostgreSQL connection string (`sslmode=require`) |
| `JWT_SECRET` | Yes | Fresh 64-character random hex string (`crypto.randomBytes(32).toString("hex")`) |
| `GEMINI_API_KEY` | Optional (for AI) | Google AI Studio key; omit to run CRM with explicit `503 AI_NOT_CONFIGURED` |
| `ADMIN_INVITE_CODE` | Recommended | Secret passphrase gating `/api/auth/bootstrap` and `/api/admin/users` |
| `NEXT_PUBLIC_APP_URL` | Yes | Production URL (e.g., `https://chaloghoomne-crm.vercel.app`) |

### Step 4: Verify Production Build & SSE Headers

1. [`next.config.ts`](../next.config.ts) sets `images: { unoptimized: true }` so local `public/images/*.png` assets serve directly.
2. `src/app/api/events/stream/route.ts` exports `dynamic = "force-dynamic"`, `runtime = "nodejs"`, and headers `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, and `X-Accel-Buffering: no`.

### Step 5: Post-Deploy Smoke Checklist

1. Check `GET /api/health` returns `200 { ok: true, database: { connected: true } }`.
2. Open `/` and confirm hero imagery, interactive `VisaDocumentFolder`, and all 6 tour packages render cleanly in Light & Dark modes.
3. Submit a test enquiry on `/` and verify it appears live inside `/dashboard` via SSE without refreshing.
4. Confirm `GET /api/auth/setup-status` reports `needsInitialSetup: false` and `POST /api/auth/bootstrap` returns `403 SETUP_LOCKED` without a valid invite code.
5. Verify AI endpoints either return cached/fresh Gemini 2.5 Flash outputs (with `GEMINI_API_KEY` set) or cleanly return `503 AI_NOT_CONFIGURED` (when unset).
