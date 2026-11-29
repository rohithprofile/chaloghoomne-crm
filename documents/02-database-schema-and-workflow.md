# 02 — Database Schema, Domain Rationale & Transaction Workflows

This document covers the **PostgreSQL 18 + Prisma 6** relational schema in [`prisma/schema.prisma`](../prisma/schema.prisma): **why** each table, enum, and composite index exists, **what** travel and visa domain constraints it enforces, and **how** multi-table mutations stay atomic via `prisma.$transaction`.

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Lead : "assignedTo"
    User ||--o{ FollowUp : "assignedTo"
    User ||--o{ VisaApplication : "handledBy"

    TourPackage ||--o{ Lead : "package"
    TourPackage ||--o{ Booking : "package"

    Lead ||--o{ FollowUp : "followUps"
    Lead ||--o{ VisaApplication : "visas"
    Lead ||--o{ Booking : "bookings"
    Lead ||--o{ AiInteractionLog : "aiLogs"

    Booking ||--o{ VisaApplication : "visas"

    User {
        string id PK "cuid()"
        string name
        string email UK
        string passwordHash "scrypt:saltHex:hashHex"
        enum role "SUPER_ADMIN | ADMIN | AGENT"
        boolean isActive
        datetime lastLoginAt
        datetime createdAt
        datetime updatedAt
    }

    TourPackage {
        string id PK "cuid()"
        string title
        string slug UK
        enum category "DOMESTIC | INTERNATIONAL"
        string destination
        string country
        int durationDays
        int durationNights
        int basePriceInr
        boolean visaRequired
        int defaultVisaSlaDays
        stringArray inclusions
        stringArray itineraryHighlights
        string imageUrl
        boolean isActive
    }

    Lead {
        string id PK "cuid()"
        string referenceCode UK "CG-LD-YYYY-..."
        string customerName
        string phone
        string whatsappNumber
        string email
        enum source
        enum inquiryType
        string destinationInterest
        datetime travelDate
        int travelersCount
        int budgetInr
        text notes
        enum status "NEW_ENQUIRY..BOOKED|LOST"
        string packageId FK "SetNull"
        string assignedToId FK "SetNull"
        json aiSummaryJson
        string aiSummaryHash "SHA-256"
        datetime aiSummaryUpdatedAt
    }

    FollowUp {
        string id PK "cuid()"
        string leadId FK "Cascade"
        string assignedToId FK "SetNull"
        enum channel "WHATSAPP | CALL | EMAIL | MEETING"
        datetime scheduledAt
        enum status "PENDING | COMPLETED | CANCELLED"
        text remarks
        text outcome
        datetime completedAt
    }

    VisaApplication {
        string id PK "cuid()"
        string applicationRef UK "CG-VS-YYYY-..."
        string leadId FK "Cascade"
        string bookingId FK "SetNull"
        string handledById FK "SetNull"
        string country
        enum visaType "TOURIST..STICKER_VISA"
        int processingSlaDays "default 4 (Dubai SLA)"
        enum status "DOCUMENTS_PENDING..REJECTED"
        json documentChecklist
        int feeAmountInr
        boolean feePaidInAdvance
        boolean otbRequired
        boolean otbCleared
        datetime travelDate
        datetime correctionInformedAt
        datetime submissionDate
        datetime expectedDecisionDate
        text embassyRemarks
    }

    Booking {
        string id PK "cuid()"
        string bookingRef UK "CG-BK-YYYY-..."
        string leadId FK "Cascade"
        string packageId FK "Restrict"
        datetime travelStartDate
        datetime travelEndDate
        int travelersCount
        int totalAmountInr
        int paidAmountInr
        enum paymentStatus "PENDING | PARTIAL | PAID | REFUNDED"
        enum bookingStatus "CONFIRMED..CANCELLED"
        text specialRequests
    }

    AiInteractionLog {
        string id PK "cuid()"
        string leadId FK "Cascade"
        enum type "LEAD_SUMMARY | WHATSAPP_REPLY"
        string intent
        string tone
        json promptContextMeta
        text generatedOutput
        string modelUsed
        int latencyMs
        datetime createdAt
    }

    CrmEvent {
        int id PK "autoincrement()"
        enum entity "LEAD..AI"
        enum action "CREATED..AI_GENERATED"
        string entityId
        string title
        string detail
        string actorName
        datetime createdAt
    }
```

---

## 2. Domain Model Rationale (WHY / WHAT / HOW)

### 2.1 `User` — Staff Identity & Non-Destructive Audit Preservation

- **Why `cuid()` & `isActive` soft disable:** Team members rotate roles or leave, and deleting a `User` row would break historical accountability on `Lead`, `FollowUp`, and `VisaApplication`. Setting `isActive = false` immediately revokes access in `getSessionUser()` (`src/lib/auth.ts`) while foreign keys use `onDelete: SetNull` to preserve audit history.
- **Roles (`Role`):** `SUPER_ADMIN` (seeded owner / first-run bootstrap account), `ADMIN` (team & package manager), and `AGENT` (sales & visa executive).
- **Seeded Local Accounts (`prisma/seed.ts`):**
  - `admin@chaloghoomne.com` (`Aarif Saifi`, `SUPER_ADMIN`)
  - `visa@chaloghoomne.com` (`Rohan Verma`, `AGENT`)

### 2.2 `TourPackage` — Single Source of Commercial Truth

- **Why explicit catalog modeling:** Storing `basePriceInr`, `durationDays`, `durationNights`, `visaRequired`, `defaultVisaSlaDays`, `inclusions`, and `itineraryHighlights` in PostgreSQL anchors both the public storefront (`/`) and the Gemini WhatsApp Reply Studio (`src/lib/ai/gemini.ts`) in verified numbers rather than unstructured prose.
- **Referential Guard (`onDelete: Restrict` on `Booking.package`):** Prevents deleting packages that have existing customer bookings (`DELETE /api/packages/[id]` returns `409 PACKAGE_HAS_BOOKINGS`, advising soft deactivation via `isActive = false`).
- **Seeded Inventory (6 packages):** 3 `INTERNATIONAL` (`Dubai Skyline & Desert Escape` — INR 54,999, `Bali Tropical Villas & Ubud Retreat` — INR 62,500, `Europe Grand Alpine Highlights` — INR 185,000) and 3 `DOMESTIC` (`Kashmir Paradise Valley & Gulmarg` — INR 28,999, `Kerala Backwaters & Munnar Mist` — INR 24,500, `Ladakh Himalayan High-Pass Expedition` — INR 36,999).

### 2.3 `Lead` — Top-of-Funnel Identity + PostgreSQL AI Cache

- **Reference Code (`CG-LD-YYYY-...`):** Human-friendly lookup code generated via `generateRefCode("CG-LD")` (`src/lib/utils.ts`) alongside `cuid()` primary keys.
- **Enums (`LeadSource`, `InquiryType`, `LeadStatus`):**
  - `LeadSource`: `LANDING_PAGE`, `WHATSAPP`, `REFERRAL`, `B2B_AGENT`, `WALK_IN`, `INSTAGRAM`
  - `InquiryType`: `VISA_ONLY`, `TOUR_PACKAGE`, `VISA_AND_PACKAGE`
  - `LeadStatus`: `NEW_ENQUIRY` → `CONTACTED` → `QUOTED` → `NEGOTIATING` → `BOOKED` / `LOST`
- **AI Cache Columns (`aiSummaryJson`, `aiSummaryHash`, `aiSummaryUpdatedAt`):** Stores the structured `AiLeadSummary` JSON alongside its deterministic `SHA-256` input snapshot digest for zero-latency cache hits.

### 2.4 `FollowUp` — Time-Bucketed Action Queue

- Separating follow-ups from `Lead` (`channel`: `WHATSAPP | CALL | EMAIL | MEETING`, `scheduledAt`, `status`: `PENDING | COMPLETED | CANCELLED`, `remarks`, `outcome`, `completedAt`) enables exact SQL bucketing in `GET /api/followups?bucket=...` (`overdue`, `today`, `upcoming`, `completed`) and preserves every customer touchpoint in `LeadIntelligenceDrawer`.

### 2.5 `VisaApplication` — Travel & Dubai Visa Operations Rules

Every column on `VisaApplication` models concrete Indian outbound and UAE visa operations constraints, evaluated server-side by `computeVisaCompliance()` (`src/lib/utils.ts`) and `enrichVisaRecord()` (`src/app/api/_helpers.ts`):

| Field / Enum | Operational Problem Solved | Implementation Detail |
| :--- | :--- | :--- |
| **`documentChecklist` (`Json`)** | Visa packs vary by destination and type (`E_VISA`, `STICKER_VISA`, `TOURIST`, `BUSINESS`, `TRANSIT`). Fixed boolean columns per document cause schema bloat. | Canonical `VisaDocumentItem[]` (`{ key, label, status: "MISSING" \| "RECEIVED" \| "VERIFIED", remark? }`), initialized via `DEFAULT_VISA_CHECKLIST` and backward-compatible with seeded boolean rows via `normalizeVisaChecklist()`. |
| **`processingSlaDays` (default `4`)** | Dubai/UAE tourist E-Visas follow a **3–4 working days** standard SLA (`defaultVisaSlaDays = 4` on Dubai package), whereas Schengen takes ~15 days. | `computeVisaCompliance()` computes `slaDeadlineAt = submissionDate + processingSlaDays * 24h` and flags `isSlaBreached` when non-terminal applications exceed the SLA. |
| **`feePaidInAdvance` + `feeAmountInr`** | Embassy/portal visa fees are non-refundable once submitted; fees are collected upfront before filing. | Explicit boolean switch highlights files blocked on fee clearance before submission (e.g., seeded `CG-VS-2026-003`). |
| **`otbRequired` & `otbCleared`** | Indian travelers flying to UAE/Dubai on ECR passports or certain carriers require **Ok To Board (OTB)** airline PNR endorsement; OTB is excluded unless explicitly cleared. | Auto-enabled when `isDubaiOrUae()` matches destination/country on landing visa enquiries (`POST /api/public/enquiries`). |
| **`travelDate` + `correctionInformedAt`** | **48-Hour Pre-Travel Correction Window:** Document or name corrections must be informed at least 48 hours before departure. | `computeVisaCompliance()` computes `correctionDeadlineAt = travelDate - 48h`, `isWithin48hWindow`, and `isCorrectionLate` (when `correctionInformedAt > deadline` or pending docs exist past the 48h cutoff). |
| **`VisaStatus.BLACKLIST_HOLD` + `embassyRemarks`** | Immigration portals (e.g., UAE GDRFA) trigger random name-similarity or prior-overstay holds that require manual supporting scans rather than rejection. | Dedicated `BLACKLIST_HOLD` status (demonstrated in seeded `CG-VS-2026-003`) surfaces immediately in `/dashboard/visas` filters and dashboard alerts. |

### 2.6 `Booking` — Repeat Trips & Partial INR Payments

- **Repeat Trips (`Lead 1 → N Booking`):** A customer captured once as a `Lead` can book multiple trips over time across different `TourPackage` records (`bookingRef`: `CG-BK-YYYY-...`).
- **Partial INR Payments:** Integer `totalAmountInr` and `paidAmountInr` avoid floating-point rounding errors. Server helper `derivePaymentStatus()` (`src/app/api/_helpers.ts`) derives `PENDING` (`0`), `PARTIAL` (`0 < paid < total`), or `PAID` (`paid >= total`, with `REFUNDED` preserved/selectable explicitly).

### 2.7 `AiInteractionLog` — AI Governance & Telemetry

- Logs every non-cached Gemini call (`LEAD_SUMMARY`, `WHATSAPP_REPLY`) with `intent`, `tone`, `promptContextMeta`, `generatedOutput`, `modelUsed`, and `latencyMs`.

### 2.8 `CrmEvent` — Monotonic Real-Time Cursor Feed

- Integer `id @default(autoincrement())` provides a strict monotonic cursor (`WHERE id > dbCursor`) for `GET /api/events/stream` SSE replay and multi-instance fallback polling.

---

## 3. Indexing Strategy

| Table | Index | Query Accelerated |
| :--- | :--- | :--- |
| `Lead` | `@@index([status, createdAt])` | Kanban/table status filtering and `groupBy(["status"])` counts in `GET /api/dashboard/stats`. |
| `FollowUp` | `@@index([status, scheduledAt])` | `overdue`, `today`, and `upcoming` queue queries in `GET /api/followups` and dashboard counts. |
| `FollowUp` | `@@index([leadId])` | Lead detail drawer timeline (`GET /api/leads/[id]`). |
| `VisaApplication` | `@@index([status, travelDate])` | Urgent `<48h` correction risk queries and non-terminal visa filtering. |
| `Booking` | `@@index([bookingStatus, travelStartDate])` | Active booking counts (`CONFIRMED`, `IN_PROGRESS`) and upcoming departure sorting. |
| `AiInteractionLog` | `@@index([leadId, createdAt])` | Recent AI summary/WhatsApp history inside `LeadIntelligenceDrawer`. |
| `CrmEvent` | `@@index([createdAt])` | Activity log time-window filtering alongside PK `id` range scans for SSE. |

---

## 4. Transactional Workflows (`prisma.$transaction`)

All multi-entity state changes execute inside `prisma.$transaction` with `publishCrmEvent(..., tx)` so business records and the `CrmEvent` feed commit atomically.

```mermaid
sequenceDiagram
    autonumber
    participant Client as Browser (/ or /dashboard)
    participant API as Next.js Route Handler
    participant Tx as prisma.$transaction (PG 18)
    participant Bus as Realtime Bus + SSE + BroadcastChannel

    rect rgb(240, 248, 255)
        Note over Client,Bus: Workflow A — Public Landing Enquiry Intake (POST /api/public/enquiries)
        Client->>API: POST /api/public/enquiries (rate-limited + publicEnquirySchema)
        API->>Tx: 1. Validate active packageId (if supplied)
        Tx->>Tx: 2. lead.create(CG-LD-..., source: LANDING_PAGE, status: NEW_ENQUIRY)
        alt inquiryType is VISA_ONLY or VISA_AND_PACKAGE
            Tx->>Tx: 3. visaApplication.create(CG-VS-..., DEFAULT_VISA_CHECKLIST, 4d Dubai SLA / OTB)
        end
        Tx->>Tx: 4. publishCrmEvent(LEAD, CREATED, tx)
        Tx-->>API: Commit atomic transaction
        API-->>Client: 201 Created { lead, visa, event }
        Client->>Bus: broadcastLocalSync() + SSE crm-event push
    end

    rect rgb(245, 252, 245)
        Note over Client,Bus: Workflow B — Lead Conversion to Booking (POST /api/bookings)
        Client->>API: POST /api/bookings (leadId, packageId, totalAmountInr, paidAmountInr)
        API->>Tx: 1. Derive PaymentStatus server-side (PENDING | PARTIAL | PAID)
        Tx->>Tx: 2. booking.create(CG-BK-...)
        Tx->>Tx: 3. lead.update(status: BOOKED, packageId)
        Tx->>Tx: 4. publishCrmEvent(BOOKING, CREATED, tx)
        Tx-->>API: Commit atomic transaction
        Bus-->>Client: Live dashboard INR revenue & Kanban column update
    end
```
