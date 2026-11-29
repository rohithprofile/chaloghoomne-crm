# 01 — System Architecture & Architectural Rationale

This document explains **why** ChaloGhoomne Mini Travel & Visa CRM is built as a unified **Next.js 16 App Router** monolith rather than a split frontend/backend stack, **how** its 3-tier real-time synchronization works without external WebSocket brokers, and **what** the exact codebase layout looks like.

---

## 1. Core Architectural Decision: Unified Next.js App Router vs. Split Express / FastAPI

### Why Not a Split Frontend + Express / FastAPI Architecture?

A common default for CRMs is a React/Vite SPA talking over REST to a standalone Express or FastAPI server. For a boutique travel & visa agency CRM deployed on serverless infrastructure (Vercel + managed PostgreSQL), a split topology introduces unnecessary failure modes and operational overhead:

| Dimension | Split Stack (Vite SPA + Express / FastAPI) | Unified Next.js 16 App Router (Chosen) |
| :--- | :--- | :--- |
| **Deployment & Cold Starts** | Requires two separate deployments (e.g., static CDN + separate API service). Serverless API containers frequently suffer cold starts and split CI/CD rollbacks. | Single deployment unit on Vercel. Public storefront (`/`), `/dashboard/*` CRM workspace, and `/api/*` Route Handlers deploy atomically. |
| **CORS & Cookie Security** | Cross-origin requests (`app.domain` → `api.domain`) trigger `OPTIONS` preflight latency and require `SameSite=None; Secure` cookies or `localStorage` bearer tokens (vulnerable to XSS). | **Zero CORS friction.** Same-origin `/api/*` requests carry `HttpOnly; SameSite=Lax` `cg_session` JWT cookies cleanly with zero preflight round-trips. |
| **Type Safety & Drift** | Backend DTOs and frontend TypeScript types drift unless OpenAPI/tRPC codegen is maintained continuously. | **Single TypeScript boundary.** `@prisma/client`, `src/types/crm.ts`, `src/lib/validations/crm.ts` (`zod` v4), API handlers, and UI components are checked together by `tsc --noEmit`. |
| **Server-Only Secret Boundary** | Requires coordinating env separation across two hosts. | Next.js enforces a hard server/client module boundary: `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, and `ADMIN_INVITE_CODE` are readable **only** on the server. |
| **Storefront Rendering** | Pure CSR SPAs delay First Contentful Paint for public tour packages. | `src/app/page.tsx` renders active PostgreSQL `TourPackage` rows on the server while sharing Fernly primitives with `/dashboard/*`. |

### Honest Tradeoff Analysis (When We *Would* Split)

A split Express/FastAPI/Go service becomes warranted only if workload physics demand separation:
1. **Long-running CPU/GPU pipelines** (>60s serverless timeouts), such as bulk passport OCR PDF extraction or headless airline GDS scraping.
2. **Tens of thousands of concurrent persistent connections** requiring stateful WebSocket fan-out clusters.
3. **Polyglot microservice boundaries** owned by separate ML and product engineering teams.

For ChaloGhoomne's workload (public enquiry capture + agency advisor team + sub-second Gemini 2.5 Flash calls), unified Next.js 16 App Router provides simpler operations, stronger type integrity, and zero CORS surface.

---

## 2. Real-Time Sync Architecture: SSE + Node `EventEmitter` + `CrmEvent` Cursor + `BroadcastChannel`

### The Problem to Solve

Travel operations happen across multiple tabs and operators simultaneously:
- A visitor submits an enquiry on `/` while `/dashboard` is open in another browser tab or on a visa executive's workstation.
- A visa executive toggles a document from `RECEIVED` to `VERIFIED`, flags `BLACKLIST_HOLD`, or records a partial INR booking payment—and dashboard KPIs, follow-up counts, and toast notifications must update immediately without manual refresh.

### Why 3-Tier Sync Instead of WebSockets or Naive Polling?

| Mechanism | Role in ChaloGhoomne | Why It Was Chosen / Rejected |
| :--- | :--- | :--- |
| **Raw WebSockets (`ws` / `Socket.IO`)** | *Not used* | Serverless HTTP runtimes do not preserve long-lived sticky TCP sockets across deployments without external paid brokers (Pusher/Ably). |
| **Blind `/api/dashboard/stats` Polling** | *Not used* | Repeatedly executing multi-table `groupBy`/`aggregate` queries across idle tabs wastes PostgreSQL connections. |
| **Tier 1 — Same-Browser IPC (`BroadcastChannel("chaloghoomne-crm")`)** | `<5 ms` local tab sync | `broadcastLocalSync()` (`src/hooks/useRealtimeSync.ts`) notifies open `/dashboard` tabs immediately when `/` submits an enquiry in the same browser. |
| **Tier 2 — In-Process Push (`Node EventEmitter`)** | `<10 ms` single-instance SSE push | `publishCrmEvent()` (`src/lib/realtime/publish.ts`) persists a `CrmEvent` row and emits it on `src/lib/realtime/bus.ts` directly into active `GET /api/events/stream` streams. |
| **Tier 3 — Cross-Instance Safety Net (`CrmEvent` Cursor + `1000 ms` Poll)** | Multi-instance & reconnect durability | `GET /api/events/stream` accepts `?since=` / `Last-Event-ID`, replays up to 15 missed events, polls `WHERE id > dbCursor` every `1000 ms` for events emitted by other server workers, and sends `: ping` every `15 s`. |

### Deduplication & Reconnect Resilience

- Every `CrmEvent` carries an `autoincrement()` integer `id`.
- `useRealtimeSync` (`src/hooks/useRealtimeSync.ts`) maintains a `seenIdsRef` (`Set<number>`, bounded at 500 entries) and `latestIdRef` watermark so duplicate signals arriving via both `BroadcastChannel` and SSE never double-trigger UI updates or lose ordering.
- On network drop, `EventSource` reconnects with exponential backoff (`min(30_000, 1000 * 2^attempt) + jitter`) passing `?since=${latestIdRef.current}`.

---

## 3. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Browser["Client Layer (Browser)"]
        Landing["Public Storefront (/)<br/>Hero + VisaDocumentFolder + 6 Packages + Enquiry Form"]
        Dash["Admin CRM Workspace (/dashboard/*)<br/>Command Dashboard, Leads, Follow-Ups, Visas, Bookings, AI"]
        BC["BroadcastChannel('chaloghoomne-crm')<br/>(&lt;5ms local tab sync)"]
        ES["EventSource Client<br/>(GET /api/events/stream?since=cursor)"]
        Landing -- "broadcastLocalSync()" --> BC
        BC -- "Instant Trigger" --> Dash
        ES -- "Live crm-event Frames" --> Dash
    end

    subgraph NextServer["Next.js 16 App Router Server Boundary"]
        Proxy["src/proxy.ts (Next 16 Request Guard)<br/>Fast cookie check on /dashboard/:path* -&gt; /login"]
        AuthGuard["src/lib/auth.ts + src/lib/rate-limit.ts<br/>jose HS256 JWT + DB isActive + Sliding-Window Limiter"]
        PublicAPI["Public &amp; Auth APIs<br/>GET /api/health, GET /api/public/packages<br/>POST /api/public/enquiries<br/>/api/auth/* (setup-status, bootstrap, login, logout, me)"]
        CrmAPI["Protected CRM APIs<br/>/api/dashboard/stats, /api/admin/users<br/>/api/leads, /api/followups, /api/visas, /api/bookings, /api/packages"]
        SSE["SSE Route Handler<br/>GET /api/events/stream<br/>(bus.ts push + 1000ms PG cursor fallback)"]
        AiSvc["Server-Only AI Service (src/lib/ai/gemini.ts)<br/>POST /api/ai/lead-summary<br/>POST /api/ai/whatsapp-reply"]

        Proxy --> Dash
        AuthGuard --> PublicAPI
        AuthGuard --> CrmAPI
        AuthGuard --> SSE
        AuthGuard --> AiSvc
    end

    subgraph DataLayer["Data &amp; External Services"]
        PG[("PostgreSQL 18<br/>Prisma 6 ORM ($transaction)<br/>8 Domain Models + CrmEvent")]
        Gemini["Google Gemini 2.5 Flash<br/>(@google/genai SDK)<br/>Server-Only GEMINI_API_KEY"]
    end

    Landing -- "HTTPS Same-Origin (No CORS)" --> PublicAPI
    Dash -- "HTTPS + cg_session HttpOnly Cookie" --> CrmAPI
    Dash -- "HTTPS + cg_session HttpOnly Cookie" --> AiSvc
    ES -- "HTTP/2 text/event-stream" --> SSE

    PublicAPI --> PG
    CrmAPI --> PG
    SSE -- "Replay &amp; Cursor Poll (id &gt; dbCursor)" --> PG
    AiSvc -- "SHA-256 Cache &amp; Authoritative Facts" --> PG
    AiSvc -- "Sandboxed &lt;customer_data&gt; + JSON Schema" --> Gemini
```

---

## 4. Exact Implemented Directory Layout

```text
c:\minicrm\
├── .env.example                                   # Safe env placeholder template (tracked)
├── .env                                           # Local secrets only (strictly gitignored)
├── .gitignore                                     # Blocks .env, .env.*, node_modules/, .next/, *.log
├── components.json                                # shadcn-compatible component & Tailwind v4 alias config
├── eslint.config.mjs                              # ESLint (next/core-web-vitals + next/typescript)
├── next.config.ts                                 # Next.js 16 config (images: { unoptimized: true })
├── package.json                                   # Scripts (dev, build, start, lint, typecheck, db:*)
├── postcss.config.mjs                             # @tailwindcss/postcss configuration
├── tsconfig.json                                  # TypeScript strict: true, @/* -> ./src/*
├── README.md                                      # Project overview, local setup & doc index
├── documents/                                     # Engineering deep-dive docs (01..05)
├── public/
│   └── images/                                    # hero-travel-atelier.png + 6 pkg-*.png assets
├── prisma/
│   ├── schema.prisma                              # 8 models, 14 enums, composite indexes
│   ├── seed.ts                                    # Idempotent seed (Demo Super Admin, Agent, 6 packages, leads, visas, bookings)
│   └── migrations/                                # Versioned Prisma SQL migrations
├── tests/
│   └── verify.ts                                  # Automated unit + live HTTP verification check
└── src/
    ├── proxy.ts                                   # Next.js 16 request proxy guarding /dashboard/:path*
    ├── types/
    │   └── crm.ts                                 # Shared TypeScript interfaces, unions & API payloads
    ├── hooks/
    │   └── useRealtimeSync.ts                     # EventSource + BroadcastChannel("chaloghoomne-crm") hook
    ├── lib/
    │   ├── prisma.ts                              # Singleton PrismaClient
    │   ├── auth.ts                                # scryptSync + timingSafeEqual + jose HS256 JWT + cg_session cookie
    │   ├── rate-limit.ts                          # Sliding-window IP/user rate limiter
    │   ├── utils.ts                               # cn(), formatInr(), WhatsApp link builder, 48h/SLA visa compliance
    │   ├── ai/
    │   │   └── gemini.ts                          # @google/genai gemini-2.5-flash, SHA-256 contextHash, sandboxing
    │   ├── realtime/
    │   │   ├── bus.ts                             # globalThis Node EventEmitter realtime pub/sub
    │   │   └── publish.ts                         # Transactional CrmEvent writer + EventEmitter emitter
    │   └── validations/
    │       └── crm.ts                             # Zod v4 schemas + parseJsonBody()
    ├── components/
    │   ├── ui/                                    # fernly-primitives.tsx, fernly-charts.tsx, icon-folder.tsx, fernly-project-dashboard.tsx
    │   ├── landing/                               # LandingExperience, LandingHeader, LandingHero, PackageShowcase, EnquiryBuilder, PolicyComplianceStrip, LoginClient, ThemeToggleButton, useLandingTheme, types
    │   └── crm/                                   # CrmShell, crm-format, LeadIntelligenceDrawer, LeadModals
    └── app/
        ├── globals.css                            # Tailwind v4 @theme + .fy-root / .fy-dark / 4-accent engine
        ├── layout.tsx                             # Plus Jakarta Sans + JetBrains Mono + metadata
        ├── page.tsx                               # Server Component public storefront
        ├── login/page.tsx                         # Admin sign-in + One-Click Demo Sign-In
        ├── setup/page.tsx                         # First-run bootstrap & invite-code setup
        ├── dashboard/
        │   ├── layout.tsx                         # Server session guard -> redirects to /login if unauthenticated
        │   ├── page.tsx                           # Command Dashboard
        │   ├── leads/page.tsx                     # Kanban + Table Leads Pipeline + AI Drawer
        │   ├── followups/page.tsx                 # Bucketed Follow-Up Queue
        │   ├── visas/page.tsx                     # Dubai/Global Visa Desk + interactive VisaDocumentFolder
        │   ├── bookings/page.tsx                  # Bookings & Partial INR Payment Ledger
        │   ├── packages/page.tsx                  # Tour Packages Catalog CRUD
        │   ├── team/page.tsx                      # Team & Access management
        │   └── settings/page.tsx                  # Profile, Theme/4-Accent Switcher & Health Diagnostics
        └── api/
            ├── _helpers.ts                        # apiError, handleRouteError, enrichVisaRecord, derivePaymentStatus
            ├── health/route.ts
            ├── public/{packages,enquiries}/route.ts
            ├── auth/{setup-status,bootstrap,login,logout,me}/route.ts
            ├── admin/users/route.ts
            ├── dashboard/stats/route.ts
            ├── events/stream/route.ts
            ├── leads/route.ts & leads/[id]/route.ts
            ├── followups/route.ts & followups/[id]/route.ts
            ├── visas/route.ts & visas/[id]/route.ts
            ├── bookings/route.ts & bookings/[id]/route.ts
            ├── packages/route.ts & packages/[id]/route.ts
            └── ai/{lead-summary,whatsapp-reply}/route.ts
```

---

## 5. Summary of Design Invariants

1. **Zero Client Secret Leakage:** Only `NEXT_PUBLIC_APP_URL` carries the `NEXT_PUBLIC_` prefix. AI, JWT, invite code, and PostgreSQL secrets never cross into client bundles.
2. **Atomic Auditability:** Every CRM mutation writes both the business entity and a `CrmEvent` record inside `prisma.$transaction`, guaranteeing consistency between PostgreSQL state and live SSE clients.
3. **Progressive Resilience:** When `GEMINI_API_KEY` is blank, AI endpoints fail explicitly with `503 AI_NOT_CONFIGURED` without degrading lead capture, visa compliance tracking, or booking ledgers.
