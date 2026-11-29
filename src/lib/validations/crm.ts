import { NextResponse } from "next/server";
import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const emptyToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : value;

const emailSchema = z
  .string()
  .trim()
  .max(160)
  .pipe(z.email({ message: "Please provide a valid email address." }))
  .transform((value) => value.toLowerCase());

const optionalEmailSchema = z.preprocess(
  emptyToUndefined,
  emailSchema.optional(),
);

const nullableEmailSchema = z.preprocess(
  emptyToNull,
  emailSchema.nullable().optional(),
);

const phoneSchema = z
  .string()
  .trim()
  .min(7, "Phone number must be at least 7 characters.")
  .max(24, "Phone number cannot exceed 24 characters.")
  .refine(
    (value) => value.replace(/\D/g, "").length >= 7,
    "Phone number must include at least 7 digits.",
  );

const optionalPhoneSchema = z.preprocess(
  emptyToUndefined,
  phoneSchema.optional(),
);

const nullablePhoneSchema = z.preprocess(
  emptyToNull,
  phoneSchema.nullable().optional(),
);

const optionalStringSchema = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

const nullableStringSchema = (max: number) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

const validDateSchema = z
  .union([z.date(), z.string().trim().min(1)])
  .transform((val, ctx) => {
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid date value.",
      });
      return z.NEVER;
    }
    return parsed;
  });

const optionalDateSchema = z.preprocess(
  emptyToUndefined,
  validDateSchema.optional(),
);

const nullableDateSchema = z.preprocess(
  emptyToNull,
  validDateSchema.nullable().optional(),
);

const optionalNonNegativeInt = (max: number) =>
  z.preprocess(
    (val) => (val === "" || val === null ? undefined : val),
    z.coerce.number().int().min(0).max(max).optional(),
  );

const nullableNonNegativeInt = (max: number) =>
  z.preprocess(
    (val) => (val === "" ? null : val),
    z.coerce.number().int().min(0).max(max).nullable().optional(),
  );

export const userRoleEnum = z.enum(["SUPER_ADMIN", "ADMIN", "AGENT"]);
export const packageCategoryEnum = z.enum(["DOMESTIC", "INTERNATIONAL"]);
export const leadSourceEnum = z.enum([
  "LANDING_PAGE",
  "WHATSAPP",
  "REFERRAL",
  "B2B_AGENT",
  "WALK_IN",
  "INSTAGRAM",
]);
export const inquiryTypeEnum = z.enum([
  "VISA_ONLY",
  "TOUR_PACKAGE",
  "VISA_AND_PACKAGE",
]);
export const leadStatusEnum = z.enum([
  "NEW_ENQUIRY",
  "CONTACTED",
  "QUOTED",
  "NEGOTIATING",
  "BOOKED",
  "LOST",
]);
export const followUpChannelEnum = z.enum([
  "WHATSAPP",
  "CALL",
  "EMAIL",
  "MEETING",
]);
export const followUpStatusEnum = z.enum([
  "PENDING",
  "COMPLETED",
  "CANCELLED",
]);
export const visaTypeEnum = z.enum([
  "TOURIST",
  "BUSINESS",
  "TRANSIT",
  "E_VISA",
  "STICKER_VISA",
]);
export const visaStatusEnum = z.enum([
  "DOCUMENTS_PENDING",
  "UNDER_REVIEW",
  "SUBMITTED_TO_EMBASSY",
  "BLACKLIST_HOLD",
  "APPROVED",
  "REJECTED",
]);
export const paymentStatusEnum = z.enum([
  "PENDING",
  "PARTIAL",
  "PAID",
  "REFUNDED",
]);
export const bookingStatusEnum = z.enum([
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

export const visaDocumentItemSchema = z.object({
  key: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(160),
  status: z.enum(["MISSING", "RECEIVED", "VERIFIED"]),
  remark: optionalStringSchema(500),
});

export const publicEnquirySchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  whatsappNumber: optionalPhoneSchema,
  email: optionalEmailSchema,
  inquiryType: inquiryTypeEnum.default("TOUR_PACKAGE"),
  destinationInterest: z.string().trim().min(2).max(160),
  packageId: optionalStringSchema(64),
  travelDate: optionalDateSchema,
  travelersCount: z.coerce.number().int().min(1).max(100).default(1),
  budgetInr: optionalNonNegativeInt(100_000_000),
  notes: optionalStringSchema(2000),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(200),
});

export const bootstrapAdminSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(200),
  inviteCode: optionalStringSchema(128),
});

export const createAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(200),
  role: z.enum(["ADMIN", "AGENT"]).default("AGENT"),
  inviteCode: optionalStringSchema(128),
});

export const updateAdminUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    role: userRoleEnum.optional(),
    isActive: z.boolean().optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(200)
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided for update.",
  );

export const createLeadSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  whatsappNumber: nullablePhoneSchema,
  email: nullableEmailSchema,
  source: leadSourceEnum.default("WHATSAPP"),
  inquiryType: inquiryTypeEnum.default("TOUR_PACKAGE"),
  destinationInterest: z.string().trim().min(2).max(160),
  travelDate: nullableDateSchema,
  travelersCount: z.coerce.number().int().min(1).max(100).default(1),
  budgetInr: nullableNonNegativeInt(100_000_000),
  notes: nullableStringSchema(4000),
  status: leadStatusEnum.default("NEW_ENQUIRY"),
  packageId: nullableStringSchema(64),
  assignedToId: nullableStringSchema(64),
});

export const updateLeadSchema = createLeadSchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one lead field must be provided for update.",
  );

export const createFollowUpSchema = z.object({
  leadId: z.string().trim().min(1).max(64),
  assignedToId: nullableStringSchema(64),
  channel: followUpChannelEnum.default("WHATSAPP"),
  scheduledAt: validDateSchema,
  status: followUpStatusEnum.default("PENDING"),
  remarks: z.string().trim().min(1).max(2000),
  outcome: nullableStringSchema(2000),
});

export const updateFollowUpSchema = z
  .object({
    assignedToId: nullableStringSchema(64),
    channel: followUpChannelEnum.optional(),
    scheduledAt: validDateSchema.optional(),
    status: followUpStatusEnum.optional(),
    remarks: z.string().trim().min(1).max(2000).optional(),
    outcome: nullableStringSchema(2000),
    completedAt: nullableDateSchema,
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one follow-up field must be provided for update.",
  );

export const createVisaSchema = z.object({
  leadId: z.string().trim().min(1).max(64),
  bookingId: nullableStringSchema(64),
  handledById: nullableStringSchema(64),
  country: z.string().trim().min(2).max(120),
  visaType: visaTypeEnum.default("TOURIST"),
  processingSlaDays: z.coerce.number().int().min(0).max(180).default(4),
  status: visaStatusEnum.default("DOCUMENTS_PENDING"),
  documentChecklist: z.array(visaDocumentItemSchema).min(1).max(30).optional(),
  feeAmountInr: z.coerce.number().int().min(0).max(5_000_000),
  feePaidInAdvance: z.boolean().default(false),
  otbRequired: z.boolean().default(false),
  otbCleared: z.boolean().default(false),
  travelDate: nullableDateSchema,
  correctionInformedAt: nullableDateSchema,
  submissionDate: nullableDateSchema,
  expectedDecisionDate: nullableDateSchema,
  embassyRemarks: nullableStringSchema(2000),
});

export const updateVisaSchema = createVisaSchema
  .omit({ leadId: true })
  .partial()
  .extend({
    leadId: z.string().trim().min(1).max(64).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one visa field must be provided for update.",
  );

export const createBookingSchema = z
  .object({
    leadId: z.string().trim().min(1).max(64),
    packageId: z.string().trim().min(1).max(64),
    travelStartDate: validDateSchema,
    travelEndDate: validDateSchema,
    travelersCount: z.coerce.number().int().min(1).max(100),
    totalAmountInr: z.coerce.number().int().min(0).max(50_000_000),
    paidAmountInr: z.coerce.number().int().min(0).max(50_000_000).default(0),
    paymentStatus: paymentStatusEnum.optional(),
    bookingStatus: bookingStatusEnum.default("CONFIRMED"),
    specialRequests: nullableStringSchema(2000),
  })
  .refine(
    (data) => data.travelEndDate >= data.travelStartDate,
    {
      message: "Travel end date cannot be earlier than start date.",
      path: ["travelEndDate"],
    },
  )
  .refine(
    (data) => data.paidAmountInr <= data.totalAmountInr,
    {
      message: "Paid amount cannot exceed total booking amount.",
      path: ["paidAmountInr"],
    },
  );

export const updateBookingSchema = z
  .object({
    travelStartDate: validDateSchema.optional(),
    travelEndDate: validDateSchema.optional(),
    travelersCount: z.coerce.number().int().min(1).max(100).optional(),
    totalAmountInr: z.coerce.number().int().min(0).max(50_000_000).optional(),
    paidAmountInr: z.coerce.number().int().min(0).max(50_000_000).optional(),
    paymentStatus: paymentStatusEnum.optional(),
    bookingStatus: bookingStatusEnum.optional(),
    specialRequests: nullableStringSchema(2000),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one booking field must be provided for update.",
  )
  .refine(
    (data) =>
      !data.travelStartDate ||
      !data.travelEndDate ||
      data.travelEndDate >= data.travelStartDate,
    {
      message: "Travel end date cannot be earlier than start date.",
      path: ["travelEndDate"],
    },
  )
  .refine(
    (data) =>
      data.paidAmountInr === undefined ||
      data.totalAmountInr === undefined ||
      data.paidAmountInr <= data.totalAmountInr,
    {
      message: "Paid amount cannot exceed total booking amount.",
      path: ["paidAmountInr"],
    },
  );

const imageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (value) =>
      value.startsWith("/") ||
      value.startsWith("https://") ||
      value.startsWith("http://"),
    "Image URL must be a local /images path or http(s) URL.",
  );

export const createPackageSchema = z.object({
  title: z.string().trim().min(3).max(160),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must contain lowercase letters, numbers, and hyphens only.",
    ),
  category: packageCategoryEnum,
  destination: z.string().trim().min(2).max(160),
  country: z.string().trim().min(2).max(120),
  durationDays: z.coerce.number().int().min(1).max(90),
  durationNights: z.coerce.number().int().min(0).max(90),
  basePriceInr: z.coerce.number().int().min(0).max(50_000_000),
  visaRequired: z.boolean().default(false),
  defaultVisaSlaDays: z.coerce.number().int().min(0).max(180).default(4),
  inclusions: z.array(z.string().trim().min(1).max(240)).min(1).max(30),
  itineraryHighlights: z.array(z.string().trim().min(1).max(240)).min(1).max(30),
  imageUrl: imageUrlSchema,
  isActive: z.boolean().default(true),
});

export const updatePackageSchema = createPackageSchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one package field must be provided for update.",
  );

export const aiLeadSummarySchema = z.object({
  leadId: z.string().trim().min(1).max(64),
  forceRefresh: z.boolean().optional().default(false),
});

export const aiWhatsAppReplySchema = z.object({
  leadId: z.string().trim().min(1).max(64),
  intent: z.enum([
    "quote",
    "doc-request",
    "48h-alert",
    "blacklist-hold",
    "otb-clearance",
    "visa-approved",
    "follow-up",
    "payment-reminder",
  ]),
  tone: z.enum(["warm", "concise", "urgent", "formal"]).default("warm"),
  customInstruction: optionalStringSchema(500),
});

export const publicChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(600),
});

export const publicChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a travel or visa question.")
    .max(500, "Message must be 500 characters or fewer."),
  history: z.array(publicChatTurnSchema).max(8).optional().default([]),
});

export async function parseJsonBody<T>(
  req: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T; error: null } | { data: null; error: NextResponse }> {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return {
      data: null,
      error: NextResponse.json(
        {
          error: {
            code: "INVALID_JSON",
            message: "Request body must be valid JSON.",
          },
        },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      data: null,
      error: NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message:
              parsed.error.issues[0]?.message ?? "Request validation failed.",
            details: flattened.fieldErrors,
          },
        },
        { status: 400 },
      ),
    };
  }

  return { data: parsed.data, error: null };
}
