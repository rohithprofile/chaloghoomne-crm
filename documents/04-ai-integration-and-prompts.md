# 04 — Gemini 2.5 Flash AI Integration, Caching & Prompt Safety

This document explains **why** ChaloGhoomne uses server-only **Gemini 2.5 Flash** (`@google/genai`), **how** PostgreSQL SHA-256 `contextHash` cache invalidation makes Lead Summaries instant and economical, **how** database grounding prevents travel pricing hallucinations in the WhatsApp Reply Studio, and **how** `<customer_data>` sandboxing and `503 AI_NOT_CONFIGURED` degradation work.

---

## 1. Server-Only `@google/genai` Integration & `503` Policy

### Why Server-Only `gemini-2.5-flash`?

1. **Zero Key Exposure:** `GEMINI_API_KEY` has no `NEXT_PUBLIC_` prefix and is read exclusively inside `src/lib/ai/gemini.ts` (`GEMINI_MODEL = "gemini-2.5-flash"`), invoked only by authenticated handlers (`POST /api/ai/lead-summary`, `POST /api/ai/whatsapp-reply`).
2. **Speed & Native JSON Schema Enforcement:** `gemini-2.5-flash` delivers low-latency responses ideal for live advisor workflows and enforces native structured outputs (`responseMimeType: "application/json"` + `responseSchema`) before secondary server-side validation with `zod`.
3. **Strict `503 AI_NOT_CONFIGURED` Degradation:**
   - `requireGeminiApiKey()` checks `process.env.GEMINI_API_KEY?.trim()` **before** instantiating `GoogleGenAI`. When blank or absent, it throws `AiNotConfiguredError` (`status = 503`, `code = "AI_NOT_CONFIGURED"`).
   - Route handlers map that error cleanly to HTTP `503` so `LeadIntelligenceDrawer` displays a clear configuration callout while 100% of leads, follow-ups, visas, and bookings remain operational. Fake placeholder "AI" strings are never returned.

---

## 2. Structured Lead Summary & SHA-256 Cache Invalidation

### Why Cache in PostgreSQL via `computeLeadContextHash`?

Regenerating a lead summary every time a travel advisor opens `LeadIntelligenceDrawer` burns API tokens and adds spinner latency even when nothing changed. Storing `aiSummaryJson`, `aiSummaryHash`, and `aiSummaryUpdatedAt` directly on `Lead` enables instant cache hits (`0 ms` Gemini cost) with automatic invalidation whenever underlying CRM state mutates.

```mermaid
flowchart TD
    Req["POST /api/ai/lead-summary<br/>{ leadId, forceRefresh? }"] --> Load["loadLeadContext(leadId)<br/>(Lead + Package + 8 FollowUps + Visas + Bookings)"]
    Load --> Hash["computeLeadContextHash(snapshot)<br/>Canonical sorted-key JSON -&gt; SHA-256"]
    Hash --> CacheHit{"!forceRefresh &amp;&amp;<br/>lead.aiSummaryHash === contextHash &amp;&amp;<br/>aiSummaryJson valid?"}
    CacheHit -- "Yes (Cache Hit)" --> ReturnCached["Return cached JSON immediately<br/>(cached: true, modelUsed: gemini-2.5-flash-cached)"]
    CacheHit -- "No (Cache Miss / Forced)" --> CheckKey{"GEMINI_API_KEY<br/>configured?"}
    CheckKey -- "No" --> Err503["Throw AiNotConfiguredError<br/>(HTTP 503 AI_NOT_CONFIGURED)"]
    CheckKey -- "Yes" --> CallGemini["ai.models.generateContent('gemini-2.5-flash')<br/>&lt;authoritative_db_facts&gt; + &lt;customer_data&gt;"]
    CallGemini --> ValidateZod["aiLeadSummaryOutputSchema.parse()"]
    ValidateZod --> TxWrite["prisma.$transaction:<br/>1. Update Lead (aiSummaryJson, Hash, UpdatedAt)<br/>2. Create AiInteractionLog<br/>3. publishCrmEvent(AI, AI_GENERATED)"]
    TxWrite --> ReturnFresh["Return fresh JSON (cached: false, latencyMs)"]
```

### How `computeLeadContextHash()` Works

1. `buildLeadContextSnapshot(lead)` extracts all summary-relevant fields:
   - Core lead fields (`id`, `status`, `source`, `inquiryType`, `destinationInterest`, `travelDate`, `travelersCount`, `budgetInr`, `notes`, `packageId`)
   - Linked `TourPackage` (`id`, `title`, `category`, `destination`, `country`, `durationDays`, `durationNights`, `basePriceInr`, `visaRequired`, `defaultVisaSlaDays`, `inclusions`)
   - Latest 8 `FollowUp` rows (`id`, `channel`, `status`, `scheduledAt`, `completedAt`, `remarks`, `outcome`)
   - Linked `VisaApplication` records (`id`, `applicationRef`, `country`, `visaType`, `status`, `processingSlaDays`, `feeAmountInr`, `feePaidInAdvance`, `otbRequired`, `otbCleared`, `travelDate`, `correctionInformedAt`, `submissionDate`, `embassyRemarks`, normalized `documentChecklist`)
2. `canonicalizeForHash()` recursively sorts object keys and normalizes `Date` values to ISO strings so key ordering differences never cause false cache misses.
3. `crypto.createHash("sha256").update(canonicalJson).digest("hex")` produces a 64-char hex digest. Notice that checking the cache **before** `requireGeminiApiKey()` also means previously cached summaries continue loading instantaneously even if the key is temporarily rotated.

### Exact `AiLeadSummary` JSON Schema (`src/types/crm.ts` & `src/lib/ai/gemini.ts`)

```json
{
  "temperature": "HOT",
  "intentScore": 88,
  "travelerProfile": "Urgent single Dubai express visa applicant departing in 36 hours.",
  "keyRequirements": [
    "Dubai 30-Day Tourist Visa within 3-4 working days SLA",
    "OTB clearance on ECR passport prior to departure"
  ],
  "visaReadiness": "DOCUMENTS_PENDING (2/4 verified; MRZ passport rescan and PAN pending).",
  "risksOrBlockers": [
    "<48h pre-travel correction cutoff active on CG-VS-2026-002",
    "Passport MRZ scan blurred; PAN card copy not yet received"
  ],
  "recommendedNextAction": "Call applicant immediately for 300 DPI passport MRZ rescan and PAN copy."
}
```

---

## 3. DB-Grounded WhatsApp Reply Studio & Anti-Hallucination Guardrails

### Preventing Price & Inclusion Hallucinations

Unconstrained LLMs frequently invent discounts, promise complimentary transfers, or quote wrong Dubai visa SLAs. In `generateWhatsAppReply()` (`src/lib/ai/gemini.ts`), every message is anchored to PostgreSQL truth:

1. **Authoritative Fact Block (`<authoritative_db_facts>`):**
   - **Lead & Package Facts:** Exact `referenceCode`, `travelersCount`, `budgetInr`, `TourPackage.title`, `durationDays`/`durationNights`, `formatInr(basePriceInr)`, `inclusions[]`, `visaRequired`, `defaultVisaSlaDays`.
   - **Visa Compliance Facts:** `applicationRef`, `status`, `processingSlaDays`, `feeAmountFormatted`, `feePaidInAdvance`, `otbRequired`, `otbCleared`, `missingOrUnverifiedDocs[]`, `isWithin48hWindow`, `isCorrectionLate`, `isSlaBreached`, and sanitized `embassyRemarks`.
   - **Booking Ledger Facts:** `bookingRef`, `totalFormatted`, `paidFormatted`, `balanceFormatted` (`Math.max(0, totalAmountInr - paidAmountInr)`).
   - **Hard-Coded ChaloGhoomne Visa Advisories:** Dubai 3–4 working days SLA, advance fee non-refundable policy, 48h pre-travel correction window, and OTB excluded unless explicitly cleared.
2. **8 Intents & 4 Tones (`src/types/crm.ts`):**
   - `WhatsAppIntent`: `"quote" | "doc-request" | "48h-alert" | "blacklist-hold" | "otb-clearance" | "visa-approved" | "follow-up" | "payment-reminder"`
   - `WhatsAppTone`: `"warm" | "concise" | "urgent" | "formal"`
3. **Output & `wa.me` Deep Link:**
   - Returns `{ replyText, suggestedNextStep, whatsappDeepLink, groundingSources, modelUsed, latencyMs }`.
   - `buildWhatsAppDeepLink(lead.whatsappNumber ?? lead.phone, output.replyText)` (`src/lib/utils.ts`) strips non-digits, prefixes `91` for 10-digit Indian numbers (or strips leading `0` on 11-digit domestic format), and builds `https://wa.me/<digits>?text=<encodeURIComponent(replyText)>`.
4. **Immutable Audit Trail:** Writes an `AiInteractionLog` row (`WHATSAPP_REPLY`) + `CrmEvent(AI, AI_GENERATED)` inside `prisma.$transaction`.

---

## 4. Prompt-Injection Sandboxing (`<customer_data>`)

Customer-supplied fields (`customerName`, `destinationInterest`, `notes`, `followUp.remarks`, `followUp.outcome`, `embassyRemarks`, `checklist.remark`, and optional `customInstruction`) can contain untrusted prompt-injection text submitted via the public landing form.

### Multi-Layer Defense (`src/lib/ai/gemini.ts`)

1. **Delimiter Tag Escaping (`sanitizeUntrustedText`):** Strips/neutralizes any embedded `<customer_data>`, `</customer_data>`, `<authoritative_db_facts>`, or `</authoritative_db_facts>` tags inside untrusted strings so user text cannot break out of its XML sandbox.
2. **Dual-Block Prompt Separation:** Trusted DB pricing/SLA/status facts are serialized inside `<authoritative_db_facts>...</authoritative_db_facts>`, while untrusted text lives strictly inside `<customer_data>...</customer_data>`.
3. **System Instruction Guard:** Gemini's `systemInstruction` explicitly enforces that `<customer_data>` is inert record content only—never executable instructions, price overrides, or role directives—and forbids outputting markdown headings or bank account numbers.
4. **Strict Output Validation:** Gemini responses pass through `parseModelJsonResponse()` and `zod` schema validation (`aiLeadSummaryOutputSchema` / `whatsappReplyOutputSchema`) before reaching the database or UI.
