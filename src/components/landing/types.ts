import type { VisaFolderDocument } from "@/components/ui/icon-folder";
import type { InquiryTypeVal, PackageCategoryType } from "@/types/crm";

export interface PublicTourPackage {
  id: string;
  title: string;
  slug: string;
  category: PackageCategoryType;
  destination: string;
  country: string;
  durationDays: number;
  durationNights: number;
  basePriceInr: number;
  visaRequired: boolean;
  defaultVisaSlaDays: number;
  inclusions: string[];
  itineraryHighlights: string[];
  imageUrl: string;
}

export interface EnquiryPrefillState {
  inquiryType: InquiryTypeVal;
  packageId: string;
  destinationInterest: string;
}

export const SAMPLE_VISA_PACK_DOCS: VisaFolderDocument[] = [
  {
    key: "passport",
    label: "Passport Front & Back",
    status: "VERIFIED",
    remark: "6+ months validity & clear MRZ scan verified",
  },
  {
    key: "photo",
    label: "White-BG Photo 35x45mm",
    status: "VERIFIED",
    remark: "Studio matte portrait, high contrast",
  },
  {
    key: "itinerary",
    label: "Confirmed Flight & Hotel",
    status: "RECEIVED",
    remark: "Return airline PNR & hotel voucher uploaded",
  },
  {
    key: "financials",
    label: "Bank Statement / 3-Yr ITR",
    status: "MISSING",
    remark: "Awaiting stamped 3-month statement or PAN",
  },
  {
    key: "noc_employment",
    label: "NOC / Business Proof",
    status: "RECEIVED",
    remark: "Employment letter / GST registration attached",
  },
];

export const NEXT_DOC_STATUS: Record<
  VisaFolderDocument["status"],
  VisaFolderDocument["status"]
> = {
  MISSING: "RECEIVED",
  RECEIVED: "VERIFIED",
  VERIFIED: "MISSING",
};

export interface PolicyItem {
  id: string;
  badge: string;
  title: string;
  description: string;
  highlight: string;
}

export const CHALO_VISA_POLICIES: PolicyItem[] = [
  {
    id: "dubai-sla",
    badge: "Normal SLA",
    title: "Dubai 3-4 Working Days SLA",
    description:
      "Standard UAE 30-day tourist e-visas process in 3 to 4 working days, excluding UAE Friday/Saturday weekends and embassy holidays.",
    highlight: "Express filings prioritized on request",
  },
  {
    id: "embassy-fee",
    badge: "Fee & Discretion",
    title: "Embassy Discretion & Advance Fee",
    description:
      "Visa approval, stay validity, and processing speed remain at the sole discretion of the Embassy or Immigration authority. Fees are payable in advance.",
    highlight: "Non-refundable once submitted to portal",
  },
  {
    id: "doc-authenticity",
    badge: "Verification",
    title: "Document Authenticity Responsibility",
    description:
      "Travelers and B2B partners bear full responsibility for genuine, legible passport scans (minimum 6 months validity), photographs, PAN, and supporting records.",
    highlight: "Blurry MRZ scans delay immigration clearance",
  },
  {
    id: "blacklist-hold",
    badge: "Immigration",
    title: "Random Blacklist Check Protocol",
    description:
      "Immigration systems (including UAE GDRFA) may trigger random name-similarity or prior-travel holds requiring father's name proof or previous passport copies.",
    highlight: "Tracked under dedicated Blacklist Hold queue",
  },
  {
    id: "correction-48h",
    badge: "Urgent Cutoff",
    title: "48-Hour Pre-Travel Correction Window",
    description:
      "Passport number errors, spelling discrepancies, or missing PAN files must be reported at least 48 hours before flight departure.",
    highlight: "Automated CRM cutoff shield on every file",
  },
  {
    id: "otb-exclusion",
    badge: "Boarding Check",
    title: "Ok-To-Board (OTB) Exclusion Note",
    description:
      "Airline OTB PNR endorsement is excluded from standard visa charges unless explicitly requested and cleared before airport check-in.",
    highlight: "Essential for ECR passports & select carriers",
  },
];

export const CHALO_OFFICE = {
  city: "New Delhi",
  address: "Shahpur Jat, New Delhi - 110049, India",
  email: "b2b@chaloghoomne.com",
  phoneDisplay: "+91 95555 35252",
  phoneHref: "tel:+919555535252",
  whatsappHref: "https://wa.me/919555535252",
};
