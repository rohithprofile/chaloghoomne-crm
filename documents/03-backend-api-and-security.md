# 03 — Backend API Contracts & Security Architecture

This document details `src/proxy.ts` and every `/api/*` Route Handler contract in Next.js 16 App Router, the **Admin Creation Security Policy**, and the defense-in-depth primitives (`scrypt`, `timingSafeEqual`, `jose` `HttpOnly` JWT, `zod` v4, and sliding-window rate limiting).

---

## 1. API & Request Guard Principles

1. **Two-Layer Access Control (`src/proxy.ts` + `requireAdminSession`):**
   - **Next.js 16 Proxy (`src/proxy.ts`):** Uses the Next.js 16 `proxy(request)` convention (`matcher: ["/dashboard/:path*"]`) to fast-redirect requests lacking the `cg_session` cookie to `/login?next=...`.
   - **Authoritative Server Verification (`src/lib/auth.ts`):** Full `jose` HS256 JWT verification plus live PostgreSQL `isActive === true` checks execute inside `src/app/dashboard/layout.tsx` (`getSessionUser()`) and inside every protected API Route Handler (`requireAdminSession(allowedRoles?)`).
2. **Consistent Error Envelope (`src/app/api/_helpers.ts`):**
   ```json
   {
     "error": {
       "code": "VALIDATION_ERROR",
       "message": "Human-readable explanation",
       "details": { "field": ["Issue"] }
     }
   }
   ```
3. **Atomic Event Emission:** Every state-changing CRM route wraps its writes and `publishCrmEvent(..., tx)` (`src/lib/realtime/publish.ts`) inside `prisma.$transaction`.

---

## 2. Complete `/api/*` Endpoint Catalog

### 2.1 System Health & Public Storefront Endpoints

| Method & Route | Auth | Validation / Params | Behavior & Side Effects |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | None | Executes `prisma.$queryRaw\`SELECT 1\`` and reports `{ ok, status, database: { connected, latencyMs }, ai: { configured, model }, auth: { jwtConfigured, inviteCodeConfigured }, timestamp }`. Never exposes secret values; returns `503` if DB is unreachable. |
| `GET /api/public/packages` | Public | Optional `?category=DOMESTIC\|INTERNATIONAL` | Returns `isActive: true` `TourPackage` records ordered by `category asc, createdAt desc`. |
| `POST /api/public/enquiries` | Public (Rate-Limited `10 / 15m` per IP) | Zod `publicEnquirySchema`: `customerName`, `phone`, `whatsappNumber?`, `email?`, `inquiryType`, `destinationInterest`, `packageId?`, `travelDate?`, `travelersCount`, `budgetInr?`, `notes?` | Validates active `packageId` if provided, then executes `prisma.$transaction`: creates `Lead` (`CG-LD-...`, `source: LANDING_PAGE`, `status: NEW_ENQUIRY`); if `inquiryType` is `VISA_ONLY` or `VISA_AND_PACKAGE`, also creates a draft `VisaApplication` (`CG-VS-...`, `DEFAULT_VISA_CHECKLIST`, 4d Dubai SLA & `otbRequired: true` for UAE/Dubai, `feeAmountInr: 7500`); calls `publishCrmEvent(LEAD, CREATED)`. Returns `201 { lead, visa, event }`. |

### 2.2 Authentication & First-Run Bootstrap Endpoints

| Method & Route | Auth | Request Payload | Behavior & Side Effects |
| :--- | :--- | :--- | :--- |
| `GET /api/auth/setup-status` | Public | None | Queries `prisma.user.count()` and returns `{ needsInitialSetup: userCount === 0, inviteCodeConfigured: Boolean(process.env.ADMIN_INVITE_CODE?.trim()) }`. Never exposes user records. |
| `POST /api/auth/bootstrap` | Public (`10 / 15m` per IP) | Zod `bootstrapAdminSchema`: `name`, `email`, `password`, `inviteCode?` | Inside `prisma.$transaction`: if `userCount === 0`, creates `SUPER_ADMIN`. If `userCount > 0`, requires non-empty `ADMIN_INVITE_CODE` env **and** matching `verifyAdminInviteCode(inviteCode)` (else `403 SETUP_LOCKED`), creating `ADMIN`. Issues `cg_session` `HttpOnly` cookie and emits `USER` `CrmEvent`. Returns `201 { user, event }`. |
| `POST /api/auth/login` | Public (`20 / 15m` per IP) | `{ demo: true }` OR Zod `loginSchema` (`email`, `password`) | Supports `{ demo: true }` resolving the active seeded `admin@chaloghoomne.com` account (`404 DEMO_USER_NOT_FOUND` if missing), or verifies `email` + `password` via `verifyPassword()` (`401 INVALID_CREDENTIALS`). Updates `lastLoginAt`, signs `jose` JWT, attaches `cg_session` cookie, returns `200 { user }`. |
| `POST /api/auth/logout` | Public / Auth | None | Clears `cg_session` cookie (`maxAge: 0`) via `clearSessionCookie()`, returns `200 { ok: true }`. |
| `GET /api/auth/me` | `requireAdminSession()` | Cookie `cg_session` | Verifies JWT & DB `isActive`, returns `200 { user }`. |

### 2.3 Admin Team Management (`/api/admin/users`)

| Method & Route | Auth | Request Payload | Behavior & Side Effects |
| :--- | :--- | :--- | :--- |
| `GET /api/admin/users` | `requireAdminSession()` | None | Lists team members (`id, name, email, role, isActive, lastLoginAt, createdAt, updatedAt, _count: { leads, followUps, visas }`) ordered by role/createdAt; omits `passwordHash`. |
| `POST /api/admin/users` | `requireAdminSession(["SUPER_ADMIN", "ADMIN"])` | Zod `createAdminUserSchema`: `name`, `email`, `password`, `role`, `inviteCode?` | If `ADMIN_INVITE_CODE` is set, verifies `verifyAdminInviteCode(inviteCode)` (`403 INVALID_INVITE_CODE`). Hashes password via `scrypt`, creates user, emits `CrmEvent(USER, CREATED)`. |
| `PATCH /api/admin/users` | `requireAdminSession(["SUPER_ADMIN", "ADMIN"])` | Zod `id` + `updateAdminUserSchema` (`name?`, `role?`, `isActive?`, `password?`) | Prevents self-deactivation (`400 CANNOT_DEACTIVATE_SELF`), restricts `SUPER_ADMIN` changes to `SUPER_ADMIN` callers (`403 FORBIDDEN`), and prevents demoting/deactivating the last active `SUPER_ADMIN` (`400 LAST_SUPER_ADMIN`). Emits `CrmEvent(USER, UPDATED)`. |

### 2.4 Dashboard SQL Aggregations & SSE Stream

| Method & Route | Auth | Query / Headers | Response & Mechanics |
| :--- | :--- | :--- | :--- |
| `GET /api/dashboard/stats` | `requireAdminSession()` | None | Executes parallel `Prisma` `groupBy`, `count`, `aggregate`, and `findMany` queries returning `DashboardStatsPayload` (`leads`, `revenue`, `followUps`, `visas`, `recentEvents`, `latestEventId`, `generatedAt`) plus `weeklyActivity` (7-day stacked enquiry/visa activity), `urgentFollowUps`, and `urgentVisas`. |
| `GET /api/events/stream` | `requireAdminSession()` | `?since=<id>` or `Last-Event-ID` | Node runtime (`force-dynamic`) SSE stream (`text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`). Replays up to 15 events newer than `since`, subscribes to `subscribeRealtimeEvents()` (`src/lib/realtime/bus.ts`) for `<10ms` push, runs a `1000ms` PostgreSQL `CrmEvent` poller (`id > dbCursor`) as multi-instance safety net, sends `: ping\n\n` every `15s`, and cleans up on `req.signal` abort. |

### 2.5 Core CRM CRUD Endpoints

All CRM endpoints enforce `requireAdminSession()`, parse bodies via `parseJsonBody()` (`zod` v4), and emit `CrmEvent` records transactionally:

| Resource | Endpoints | Validation & Domain Rules |
| :--- | :--- | :--- |
| **Leads** | `GET /api/leads`, `POST /api/leads`<br/>`GET /api/leads/[id]`, `PATCH /api/leads/[id]`, `DELETE /api/leads/[id]` | Filterable by `q`, `status`, `source`, `inquiryType`, `assignedToId`. Detail view includes `package`, `assignedTo`, `followUps`, `visas`, `bookings`, and `aiLogs`. |
| **Follow-Ups** | `GET /api/followups`, `POST /api/followups`<br/>`PATCH /api/followups/[id]`, `DELETE /api/followups/[id]` | Supports `bucket=all\|overdue\|today\|upcoming\|completed`, `leadId`, `assignedToId`. Marking `COMPLETED` records `completedAt` and `outcome`. |
| **Visas** | `GET /api/visas`, `POST /api/visas`<br/>`PATCH /api/visas/[id]`, `DELETE /api/visas/[id]` | Filterable by `status`, `country`, `leadId`, `urgent48h=true`, `otbPending=true`, `q`. Every response enriches records via `enrichVisaRecord()` with `normalizeVisaChecklist()` and `computeVisaCompliance()`. |
| **Bookings** | `GET /api/bookings`, `POST /api/bookings`<br/>`PATCH /api/bookings/[id]` | Filterable by `bookingStatus`, `paymentStatus`, `leadId`, `q`. `POST /api/bookings` atomically creates `Booking`, derives `paymentStatus`, and updates `Lead.status = BOOKED`. |
| **Packages** | `GET /api/packages`, `POST /api/packages`<br/>`GET /api/packages/[id]`, `PATCH /api/packages/[id]`, `DELETE /api/packages/[id]` | `GET` supports `category`, `activeOnly`, `q`. `DELETE` guards historical bookings with `409 PACKAGE_HAS_BOOKINGS`. |

### 2.6 Server-Only AI Endpoints

| Method & Route | Auth & Rate Limit | Request Payload | Behavior & Guardrails |
| :--- | :--- | :--- | :--- |
| `POST /api/ai/lead-summary` | `requireAdminSession()` + `20 / 60s` (`ai:${user.id}`) | Zod `aiLeadSummarySchema` (`leadId`, `forceRefresh?`) | Calls `generateLeadSummary()`. Maps `AiNotConfiguredError` → `503 AI_NOT_CONFIGURED` and `AiLeadNotFoundError` → `404 NOT_FOUND`. |
| `POST /api/ai/whatsapp-reply` | `requireAdminSession()` + `20 / 60s` (`ai:${user.id}`) | Zod `aiWhatsAppReplySchema` (`leadId`, `intent`, `tone`, `customInstruction?`) | Calls `generateWhatsAppReply()`. Maps `AiNotConfiguredError` → `503 AI_NOT_CONFIGURED` and `AiLeadNotFoundError` → `404 NOT_FOUND`. |

---

## 3. Admin Creation Security Policy

Leaving an open `/register` endpoint exposed in production is a common CRM vulnerability. ChaloGhoomne enforces a strict **4-Pillar Admin Creation Policy**:

```mermaid
flowchart TD
    Visit["Operator visits /setup or /login"] --> Status{"GET /api/auth/setup-status<br/>userCount == 0?"}
    Status -- "Yes (Empty Database)" --> Bootstrap["POST /api/auth/bootstrap<br/>Creates initial SUPER_ADMIN"]
    Bootstrap --> Cookie["Issue cg_session HttpOnly JWT Cookie"]

    Status -- "No (userCount &gt; 0)" --> Gate{"ADMIN_INVITE_CODE env set<br/>AND verifyAdminInviteCode(code)?"}
    Gate -- "No / Missing / Mismatch" --> Locked["403 SETUP_LOCKED<br/>Self-registration blocked"]
    Gate -- "Yes (Valid Invite Code)" --> InviteAdmin["POST /api/auth/bootstrap<br/>Creates ADMIN (not SUPER_ADMIN)"]
    InviteAdmin --> Cookie

    Locked --> AuthPath{"Sign-In Options at /login"}
    AuthPath -- "Email &amp; Password" --> Login["POST /api/auth/login<br/>scrypt + timingSafeEqual"]
    AuthPath -- "One-Click Demo Admin" --> DemoLogin["POST /api/auth/login { demo: true }<br/>Resolves seeded admin@chaloghoomne.com"]
    Login --> Cookie
    DemoLogin --> Cookie

    Cookie --> TeamCheck{"Authenticated SUPER_ADMIN / ADMIN?"}
    TeamCheck -- "Yes" --> TeamCreate["POST /api/admin/users<br/>Provision ADMIN / AGENT team accounts"]
    TeamCheck -- "No (AGENT)" --> Deny403["403 FORBIDDEN"]
```

### Policy Summary

1. **First-Run Bootstrap Lock (`userCount > 0`):** On an empty DB, `POST /api/auth/bootstrap` creates the single initial `SUPER_ADMIN`. Once `userCount > 0`, bootstrap rejects uninvited signups with `403 SETUP_LOCKED`.
2. **Optional `ADMIN_INVITE_CODE`:** When `ADMIN_INVITE_CODE` is configured, both invited bootstrap (`ADMIN` role) and `POST /api/admin/users` require matching the code via `verifyAdminInviteCode()`.
3. **Authenticated Team Creation (`/dashboard/team` → `/api/admin/users`):** Additional `ADMIN` or `AGENT` accounts can only be provisioned by an authenticated `SUPER_ADMIN` or `ADMIN`.
4. **One-Click Demo Sign-In (`{ demo: true }`):** Strictly targets the seeded `admin@chaloghoomne.com` account inside `POST /api/auth/login`, issuing a genuine `jose` JWT cookie (`404` if not seeded)—never bypassing session verification.

---

## 4. Cryptographic, Validation & Rate-Limiting Mechanics

### 4.1 Password Hashing (`scrypt` + `timingSafeEqual`)

Implemented in `src/lib/auth.ts`:
- **Format:** `scrypt:<32-char-saltHex>:<128-char-hashHex>` (matching `prisma/seed.ts`).
- **Hashing:** `crypto.randomBytes(16).toString("hex")` generates a unique 128-bit salt; `crypto.scryptSync(password, saltHex, 64).toString("hex")` derives a 64-byte memory-hard digest without native C++ `bcrypt` compilation dependencies.
- **Verification:** `verifyPassword()` validates strict hex structure, derives `scryptSync(candidate, saltHex, expectedBuf.length)`, checks buffer length equality, and compares with `crypto.timingSafeEqual(derivedBuf, expectedBuf)` to eliminate timing side-channels.
- **Invite Code Verification:** `verifyAdminInviteCode()` hashes both expected and provided strings via SHA-256 to fixed 32-byte digests before `crypto.timingSafeEqual` so code length cannot leak via timing.

### 4.2 Session Tokens (`jose` `HttpOnly` JWT Cookie `cg_session`)

- **Why `HttpOnly` Cookie over `localStorage`:** Prevents JavaScript / XSS access to session tokens.
- **Settings (`attachSessionCookie`):**
  - Cookie name: `cg_session`
  - Algorithm & Expiry: `HS256` signed with `process.env.JWT_SECRET` (throws explicit config error if missing), `7d` (`604,800s`) max-age
  - Flags: `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `secure: process.env.NODE_ENV === "production"`
- **Live Revocation Check:** `getSessionUser()` re-queries `prisma.user.findUnique({ select: { isActive: true, role: true, ... } })`, so deactivating a user immediately invalidates active cookies.

### 4.3 Input Validation (`zod` v4)

All request bodies pass through `parseJsonBody(req, schema)` (`src/lib/validations/crm.ts`) before Prisma executes, returning HTTP `400 VALIDATION_ERROR` with `z.flattenError(error).fieldErrors` and blocking unknown-field mass assignment.

### 4.4 Sliding-Window Rate Limiter (`src/lib/rate-limit.ts`)

`checkRateLimit(key, maxRequests, windowMs)` maintains a `globalThis.__cgRateLimitStore` `Map<string, number[]>` (auto-pruning above `5,000` buckets) and returns HTTP `429 RATE_LIMITED` with `Retry-After`:

| Endpoint | Bucket Key | Limit |
| :--- | :--- | :--- |
| `POST /api/public/enquiries` | `public-enquiry:<ip>` | `10` requests / `15 min` |
| `POST /api/auth/bootstrap` | `auth-bootstrap:<ip>` | `10` requests / `15 min` |
| `POST /api/auth/login` | `auth-login:<ip>` | `20` requests / `15 min` |
| `POST /api/ai/lead-summary` | `ai:<user.id>` | `20` requests / `60 sec` |
| `POST /api/ai/whatsapp-reply` | `ai:<user.id>` | `20` requests / `60 sec` |

> **Scale Tradeoff:** In-memory sliding-window buckets add zero latency/cost for single-node or small-team deployments; multi-region serverless scaling can swap `rateLimitStore` for Upstash Redis without changing route callers.
