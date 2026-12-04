import crypto from "node:crypto";
import {
  BookingStatus,
  CrmAction,
  CrmEntity,
  FollowUpChannel,
  FollowUpStatus,
  InquiryType,
  LeadSource,
  LeadStatus,
  PackageCategory,
  PaymentStatus,
  PrismaClient,
  Role,
  VisaStatus,
  VisaType,
} from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const saltHex = crypto.randomBytes(16).toString("hex");
  const hashHex = crypto.scryptSync(password, saltHex, 64).toString("hex");
  return `scrypt:${saltHex}:${hashHex}`;
}

function addHours(base: Date, hours: number): Date {
  return new Date(base.getTime() + hours * 60 * 60 * 1000);
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

async function main() {
  if (!process.argv.includes("--force")) {
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      console.log("[seed] Database already contains users — skipping demo seed (pass --force to re-seed).");
      return;
    }
  }

  const now = new Date();

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@chaloghoomne.com" },
    update: {
      name: "Aarif Saifi",
      role: Role.SUPER_ADMIN,
      isActive: true,
      passwordHash: hashPassword("ChaloAdmin@2026"),
    },
    create: {
      name: "Aarif Saifi",
      email: "admin@chaloghoomne.com",
      passwordHash: hashPassword("ChaloAdmin@2026"),
      role: Role.SUPER_ADMIN,
      isActive: true,
    },
  });

  const visaAgent = await prisma.user.upsert({
    where: { email: "visa@chaloghoomne.com" },
    update: {
      name: "Rohan Verma",
      role: Role.AGENT,
      isActive: true,
      passwordHash: hashPassword("ChaloVisa@2026"),
    },
    create: {
      name: "Rohan Verma",
      email: "visa@chaloghoomne.com",
      passwordHash: hashPassword("ChaloVisa@2026"),
      role: Role.AGENT,
      isActive: true,
    },
  });

  const packageSeeds = [
    {
      title: "Dubai Skyline & Desert Escape",
      slug: "dubai-skyline-desert-escape",
      category: PackageCategory.INTERNATIONAL,
      destination: "Dubai",
      country: "United Arab Emirates",
      durationDays: 5,
      durationNights: 4,
      basePriceInr: 54999,
      visaRequired: true,
      defaultVisaSlaDays: 4,
      inclusions: [
        "4-star Downtown Dubai hotel with daily breakfast",
        "30-Day UAE Tourist E-Visa & OTB support",
        "Burj Khalifa 124th floor & Dubai Mall evening transfer",
        "Premium Desert Safari with BBQ dinner",
        "Return DXB airport private transfers",
      ],
      itineraryHighlights: [
        "Day 1: Arrival at DXB & Marina Dhow Cruise",
        "Day 2: Half-day Dubai City Tour & Burj Khalifa",
        "Day 3: Afternoon Dune Bashing & Desert Camp",
        "Day 4: Abu Dhabi Grand Mosque or Free Shopping Day",
        "Day 5: Check-out & Airport Drop",
      ],
      imageUrl: "/images/pkg-dubai.png",
      isActive: true,
    },
    {
      title: "Bali Tropical Villas & Ubud Retreat",
      slug: "bali-tropical-villas-ubud",
      category: PackageCategory.INTERNATIONAL,
      destination: "Bali",
      country: "Indonesia",
      durationDays: 6,
      durationNights: 5,
      basePriceInr: 62500,
      visaRequired: true,
      defaultVisaSlaDays: 3,
      inclusions: [
        "3N Seminyak Boutique Resort + 2N Ubud Pool Villa",
        "Daily breakfast & private AC chauffeur",
        "Nusa Penida West Island fast-boat excursion",
        "Uluwatu Temple & Kecak Fire Dance tickets",
        "Visa-on-Arrival documentation assistance",
      ],
      itineraryHighlights: [
        "Day 1: Denpasar arrival & Seminyak sunset",
        "Day 2: Nusa Penida Kelingking & Broken Beach",
        "Day 3: Water sports at Benoa & Uluwatu cliff",
        "Day 4: Transfer to Ubud, Tegenungan Waterfall & Swing",
        "Day 5: Kintamani Volcano view & Rice Terraces",
        "Day 6: Departure from Ngurah Rai Airport",
      ],
      imageUrl: "/images/pkg-bali.png",
      isActive: true,
    },
    {
      title: "Europe Grand Alpine Highlights",
      slug: "europe-grand-alpine-highlights",
      category: PackageCategory.INTERNATIONAL,
      destination: "Paris & Swiss Alps",
      country: "France & Switzerland",
      durationDays: 9,
      durationNights: 8,
      basePriceInr: 185000,
      visaRequired: true,
      defaultVisaSlaDays: 15,
      inclusions: [
        "4-star city-centre stays in Paris, Lucerne & Zurich",
        "Schengen Sticker Visa filing & VFS appointment kit",
        "Eiffel Tower 2nd Level & Seine River Cruise",
        "Mt. Titlis Rotair Cable Car & Swiss Pass",
        "Daily continental breakfast & intercity TGV rail",
      ],
      itineraryHighlights: [
        "Day 1-3: Paris Louvre, Eiffel Tower & Versailles",
        "Day 4-6: TGV to Basel, Lucerne & Mt. Titlis snow peak",
        "Day 7-8: Interlaken, Rhine Falls & Zurich Old Town",
        "Day 9: Fly back from Zurich International Airport",
      ],
      imageUrl: "/images/pkg-europe.png",
      isActive: true,
    },
    {
      title: "Kashmir Paradise Valley & Gulmarg",
      slug: "kashmir-paradise-valley-gulmarg",
      category: PackageCategory.DOMESTIC,
      destination: "Srinagar, Gulmarg & Pahalgam",
      country: "India",
      durationDays: 6,
      durationNights: 5,
      basePriceInr: 28999,
      visaRequired: false,
      defaultVisaSlaDays: 0,
      inclusions: [
        "1N Deluxe Dal Lake Houseboat + 4N 4-star hotels",
        "MAP meal plan (breakfast & dinner)",
        "1-hour Shikara ride on Dal Lake",
        "Gulmarg Gondola Phase 1 coordination",
        "Private Innova Crysta throughout itinerary",
      ],
      itineraryHighlights: [
        "Day 1: Srinagar arrival, Mughal Gardens & Shikara",
        "Day 2: Gulmarg meadow & Gondola ascent",
        "Day 3: Pahalgam Lidder Valley & Betaab Valley",
        "Day 4: Aru Valley & saffron fields visit",
        "Day 5: Sonamarg day trip (weather permitting)",
        "Day 6: Srinagar airport drop",
      ],
      imageUrl: "/images/pkg-kashmir.png",
      isActive: true,
    },
    {
      title: "Kerala Backwaters & Munnar Mist",
      slug: "kerala-backwaters-munnar-mist",
      category: PackageCategory.DOMESTIC,
      destination: "Munnar, Thekkady & Alleppey",
      country: "India",
      durationDays: 5,
      durationNights: 4,
      basePriceInr: 24500,
      visaRequired: false,
      defaultVisaSlaDays: 0,
      inclusions: [
        "2N Munnar Tea Estate Resort + 1N Thekkady + 1N Houseboat",
        "All meals on private Alleppey Houseboat",
        "Eravikulam National Park & Tea Museum entry",
        "Periyar Lake boat safari & Spice Plantation tour",
        "Cochin airport pickup and drop in private sedan",
      ],
      itineraryHighlights: [
        "Day 1: Kochi pickup & Cheeyappara Waterfalls to Munnar",
        "Day 2: Mattupetty Dam, Echo Point & Tea Gardens",
        "Day 3: Thekkady spice walk & Kathakali evening show",
        "Day 4: Alleppey private backwater cruise overnight",
        "Day 5: Fort Kochi sightseeing & airport departure",
      ],
      imageUrl: "/images/pkg-kerala.png",
      isActive: true,
    },
    {
      title: "Ladakh Himalayan High-Pass Expedition",
      slug: "ladakh-himalayan-expedition",
      category: PackageCategory.DOMESTIC,
      destination: "Leh, Nubra & Pangong Tso",
      country: "India",
      durationDays: 7,
      durationNights: 6,
      basePriceInr: 36999,
      visaRequired: false,
      defaultVisaSlaDays: 0,
      inclusions: [
        "Boutique stays in Leh, Hunder Camp & Pangong cottages",
        "Inner Line Permits & Oxygen cylinder in vehicle",
        "Khardung La & Chang La high-altitude crossings",
        "Double-humped Bactrian camel ride coordination",
        "Dedicated SUV with experienced mountain driver",
      ],
      itineraryHighlights: [
        "Day 1: Leh arrival & complete acclimatization",
        "Day 2: Sham Valley, Magnetic Hill & Hall of Fame",
        "Day 3: Khardung La pass to Nubra Valley dunes",
        "Day 4: Diskit Monastery & Shyok route to Pangong Lake",
        "Day 5: Sunrise at Pangong Tso & drive back to Leh",
        "Day 6: Thiksey Monastery & Leh local bazaar",
        "Day 7: Early morning Leh airport drop",
      ],
      imageUrl: "/images/pkg-ladakh.png",
      isActive: true,
    },
  ];

  const packagesBySlug = new Map<string, { id: string; title: string }>();
  for (const pkg of packageSeeds) {
    const saved = await prisma.tourPackage.upsert({
      where: { slug: pkg.slug },
      update: pkg,
      create: pkg,
    });
    packagesBySlug.set(saved.slug, { id: saved.id, title: saved.title });
  }

  const dubaiPkg = packagesBySlug.get("dubai-skyline-desert-escape")!;
  const baliPkg = packagesBySlug.get("bali-tropical-villas-ubud")!;
  const europePkg = packagesBySlug.get("europe-grand-alpine-highlights")!;
  const kashmirPkg = packagesBySlug.get("kashmir-paradise-valley-gulmarg")!;
  const keralaPkg = packagesBySlug.get("kerala-backwaters-munnar-mist")!;
  const ladakhPkg = packagesBySlug.get("ladakh-himalayan-expedition")!;

  const leadSeeds = [
    {
      referenceCode: "CG-LD-2026-001",
      customerName: "Aarav Mehta",
      phone: "+91 98204 51120",
      whatsappNumber: "+91 98204 51120",
      email: "aarav.mehta@example.in",
      source: LeadSource.WHATSAPP,
      inquiryType: InquiryType.VISA_AND_PACKAGE,
      destinationInterest: "Dubai, UAE",
      travelDate: addDays(now, 14),
      travelersCount: 2,
      budgetInr: 115000,
      notes: "Honeymoon couple flying from Mumbai; requested Burj view upgrade and priority UAE tourist visa with OTB.",
      status: LeadStatus.BOOKED,
      packageId: dubaiPkg.id,
      assignedToId: adminUser.id,
    },
    {
      referenceCode: "CG-LD-2026-002",
      customerName: "Priya Nair",
      phone: "+91 98450 77819",
      whatsappNumber: "+91 98450 77819",
      email: "priya.nair@example.in",
      source: LeadSource.LANDING_PAGE,
      inquiryType: InquiryType.TOUR_PACKAGE,
      destinationInterest: "Kerala Backwaters",
      travelDate: addDays(now, 9),
      travelersCount: 4,
      budgetInr: 100000,
      notes: "Family of 4 from Bengaluru including senior parents; needs ground-floor rooms in Munnar and private AC houseboat.",
      status: LeadStatus.BOOKED,
      packageId: keralaPkg.id,
      assignedToId: adminUser.id,
    },
    {
      referenceCode: "CG-LD-2026-003",
      customerName: "Vikramaditya Singhania",
      phone: "+91 98111 30492",
      whatsappNumber: "+91 98111 30492",
      email: "vikram.singhania@example.in",
      source: LeadSource.REFERRAL,
      inquiryType: InquiryType.VISA_AND_PACKAGE,
      destinationInterest: "Paris & Switzerland",
      travelDate: addDays(now, 32),
      travelersCount: 2,
      budgetInr: 380000,
      notes: "Referred by past corporate client; requires Schengen sticker visa biometric scheduling in New Delhi.",
      status: LeadStatus.BOOKED,
      packageId: europePkg.id,
      assignedToId: visaAgent.id,
    },
    {
      referenceCode: "CG-LD-2026-004",
      customerName: "Neha Kapoor",
      phone: "+91 97654 22310",
      whatsappNumber: "+91 97654 22310",
      email: "neha.kapoor@example.in",
      source: LeadSource.INSTAGRAM,
      inquiryType: InquiryType.TOUR_PACKAGE,
      destinationInterest: "Bali, Indonesia",
      travelDate: addDays(now, 21),
      travelersCount: 3,
      budgetInr: 195000,
      notes: "Friends trip from Pune; comparing Seminyak vs Canggu villa upgrade before paying token advance.",
      status: LeadStatus.NEGOTIATING,
      packageId: baliPkg.id,
      assignedToId: adminUser.id,
    },
    {
      referenceCode: "CG-LD-2026-005",
      customerName: "Siddharth Malhotra",
      phone: "+91 99102 64588",
      whatsappNumber: "+91 99102 64588",
      email: "siddharth.m@example.in",
      source: LeadSource.B2B_AGENT,
      inquiryType: InquiryType.VISA_ONLY,
      destinationInterest: "Dubai Express Visa",
      travelDate: addHours(now, 36),
      travelersCount: 1,
      budgetInr: 9500,
      notes: "Urgent departure in under 48 hours; passport scan has glare on MRZ line and OTB clearance required for ECR passport.",
      status: LeadStatus.QUOTED,
      packageId: dubaiPkg.id,
      assignedToId: visaAgent.id,
    },
    {
      referenceCode: "CG-LD-2026-006",
      customerName: "Fatima Al-Mansoor",
      phone: "+91 98332 10945",
      whatsappNumber: "+91 98332 10945",
      email: "fatima.mansoor@example.in",
      source: LeadSource.WALK_IN,
      inquiryType: InquiryType.VISA_ONLY,
      destinationInterest: "Dubai 30-Day Tourist Visa",
      travelDate: addDays(now, 11),
      travelersCount: 1,
      budgetInr: 8500,
      notes: "Walk-in applicant at Connaught Place desk; UAE immigration portal flagged partial name similarity for manual verification.",
      status: LeadStatus.CONTACTED,
      packageId: dubaiPkg.id,
      assignedToId: visaAgent.id,
    },
    {
      referenceCode: "CG-LD-2026-007",
      customerName: "Rajeshwari Iyer",
      phone: "+91 94441 88902",
      whatsappNumber: "+91 94441 88902",
      email: "rajeshwari.iyer@example.in",
      source: LeadSource.LANDING_PAGE,
      inquiryType: InquiryType.TOUR_PACKAGE,
      destinationInterest: "Kashmir Valley",
      travelDate: addDays(now, 25),
      travelersCount: 5,
      budgetInr: 150000,
      notes: "Submitted via website package modal; looking for Gulmarg Gondola tickets included in quotation.",
      status: LeadStatus.NEW_ENQUIRY,
      packageId: kashmirPkg.id,
      assignedToId: adminUser.id,
    },
    {
      referenceCode: "CG-LD-2026-008",
      customerName: "Kabir Deshmukh",
      phone: "+91 98230 41277",
      whatsappNumber: "+91 98230 41277",
      email: "kabir.d@example.in",
      source: LeadSource.WHATSAPP,
      inquiryType: InquiryType.TOUR_PACKAGE,
      destinationInterest: "Leh Ladakh",
      travelDate: addDays(now, 45),
      travelersCount: 2,
      budgetInr: 72000,
      notes: "Postponed trip to next season due to office leave rescheduling.",
      status: LeadStatus.LOST,
      packageId: ladakhPkg.id,
      assignedToId: adminUser.id,
    },
  ];

  const leadsByRef = new Map<string, { id: string; customerName: string }>();
  for (const lead of leadSeeds) {
    const saved = await prisma.lead.upsert({
      where: { referenceCode: lead.referenceCode },
      update: lead,
      create: lead,
    });
    leadsByRef.set(saved.referenceCode, { id: saved.id, customerName: saved.customerName });
  }

  const bookingSeeds = [
    {
      bookingRef: "CG-BK-2026-001",
      leadId: leadsByRef.get("CG-LD-2026-001")!.id,
      packageId: dubaiPkg.id,
      travelStartDate: addDays(now, 14),
      travelEndDate: addDays(now, 18),
      travelersCount: 2,
      totalAmountInr: 109998,
      paidAmountInr: 109998,
      paymentStatus: PaymentStatus.PAID,
      bookingStatus: BookingStatus.CONFIRMED,
      specialRequests: "High-floor king bed room & vegetarian desert safari menu.",
    },
    {
      bookingRef: "CG-BK-2026-002",
      leadId: leadsByRef.get("CG-LD-2026-002")!.id,
      packageId: keralaPkg.id,
      travelStartDate: addDays(now, 9),
      travelEndDate: addDays(now, 13),
      travelersCount: 4,
      totalAmountInr: 98000,
      paidAmountInr: 45000,
      paymentStatus: PaymentStatus.PARTIAL,
      bookingStatus: BookingStatus.IN_PROGRESS,
      specialRequests: "Wheelchair assistance at Kochi airport and calm backwater berth.",
    },
    {
      bookingRef: "CG-BK-2026-003",
      leadId: leadsByRef.get("CG-LD-2026-003")!.id,
      packageId: europePkg.id,
      travelStartDate: addDays(now, 32),
      travelEndDate: addDays(now, 40),
      travelersCount: 2,
      totalAmountInr: 370000,
      paidAmountInr: 150000,
      paymentStatus: PaymentStatus.PARTIAL,
      bookingStatus: BookingStatus.CONFIRMED,
      specialRequests: "Window seats on TGV Paris-Basel leg and Jain meal preference.",
    },
  ];

  const bookingsByRef = new Map<string, { id: string }>();
  for (const booking of bookingSeeds) {
    const saved = await prisma.booking.upsert({
      where: { bookingRef: booking.bookingRef },
      update: booking,
      create: booking,
    });
    bookingsByRef.set(saved.bookingRef, { id: saved.id });
  }

  const visaSeeds = [
    {
      applicationRef: "CG-VS-2026-001",
      leadId: leadsByRef.get("CG-LD-2026-001")!.id,
      bookingId: bookingsByRef.get("CG-BK-2026-001")!.id,
      handledById: visaAgent.id,
      country: "United Arab Emirates (Dubai)",
      visaType: VisaType.E_VISA,
      processingSlaDays: 4,
      status: VisaStatus.APPROVED,
      documentChecklist: [
        { key: "passport", label: "Passport Front & Back (6m+ validity)", required: true, submitted: true, verified: true },
        { key: "photo", label: "White Background Passport Photo", required: true, submitted: true, verified: true },
        { key: "flight_ticket", label: "Confirmed Return Air Ticket", required: true, submitted: true, verified: true },
        { key: "hotel_voucher", label: "Dubai Hotel Confirmation", required: true, submitted: true, verified: true },
        { key: "pan_card", label: "PAN Card Copy", required: true, submitted: true, verified: true },
      ],
      feeAmountInr: 7500,
      feePaidInAdvance: true,
      otbRequired: true,
      otbCleared: true,
      travelDate: addDays(now, 14),
      correctionInformedAt: null,
      submissionDate: addDays(now, -4),
      expectedDecisionDate: addDays(now, -1),
      embassyRemarks: "Dubai 30-day tourist E-Visa issued within 3 working days; OTB updated on airline PNR.",
    },
    {
      applicationRef: "CG-VS-2026-002",
      leadId: leadsByRef.get("CG-LD-2026-005")!.id,
      bookingId: null,
      handledById: visaAgent.id,
      country: "United Arab Emirates (Dubai)",
      visaType: VisaType.TOURIST,
      processingSlaDays: 4,
      status: VisaStatus.DOCUMENTS_PENDING,
      documentChecklist: [
        { key: "passport", label: "Passport Front & Back (6m+ validity)", required: true, submitted: true, verified: false, remark: "MRZ bottom line blurred; crisp 300 DPI rescan requested" },
        { key: "photo", label: "White Background Passport Photo", required: true, submitted: true, verified: true },
        { key: "flight_ticket", label: "Confirmed Return Air Ticket", required: true, submitted: true, verified: true },
        { key: "pan_card", label: "PAN Card Copy", required: true, submitted: false, verified: false },
      ],
      feeAmountInr: 8200,
      feePaidInAdvance: true,
      otbRequired: true,
      otbCleared: false,
      travelDate: addHours(now, 36),
      correctionInformedAt: null,
      submissionDate: null,
      expectedDecisionDate: addDays(now, 4),
      embassyRemarks: "CRITICAL <48h TRAVEL ALERT: Inform traveler immediately for passport rescan & PAN upload before SLA cutoff.",
    },
    {
      applicationRef: "CG-VS-2026-003",
      leadId: leadsByRef.get("CG-LD-2026-006")!.id,
      bookingId: null,
      handledById: visaAgent.id,
      country: "United Arab Emirates (Dubai)",
      visaType: VisaType.TOURIST,
      processingSlaDays: 4,
      status: VisaStatus.BLACKLIST_HOLD,
      documentChecklist: [
        { key: "passport", label: "Passport Front & Back (6m+ validity)", required: true, submitted: true, verified: true },
        { key: "photo", label: "White Background Passport Photo", required: true, submitted: true, verified: true },
        { key: "flight_ticket", label: "Confirmed Return Air Ticket", required: true, submitted: true, verified: true },
        { key: "father_name_proof", label: "Father Name / Old Passport Supporting Scan", required: true, submitted: false, verified: false },
      ],
      feeAmountInr: 7800,
      feePaidInAdvance: false,
      otbRequired: true,
      otbCleared: false,
      travelDate: addDays(now, 11),
      correctionInformedAt: addHours(now, -6),
      submissionDate: addDays(now, -2),
      expectedDecisionDate: addDays(now, 2),
      embassyRemarks: "Random GDRFA name-match blacklist hold triggered; awaiting supporting old passport scan and advance fee clearance.",
    },
    {
      applicationRef: "CG-VS-2026-004",
      leadId: leadsByRef.get("CG-LD-2026-003")!.id,
      bookingId: bookingsByRef.get("CG-BK-2026-003")!.id,
      handledById: adminUser.id,
      country: "France (Schengen)",
      visaType: VisaType.STICKER_VISA,
      processingSlaDays: 15,
      status: VisaStatus.SUBMITTED_TO_EMBASSY,
      documentChecklist: [
        { key: "passport", label: "Original Passport (2 blank pages)", required: true, submitted: true, verified: true },
        { key: "photo", label: "Schengen 35x45mm Matte Photo", required: true, submitted: true, verified: true },
        { key: "travel_insurance", label: "EUR 30,000 Schengen Medical Insurance", required: true, submitted: true, verified: true },
        { key: "financial_itr", label: "3-Year ITR & Employment NOC", required: true, submitted: true, verified: true },
        { key: "hotel_rail", label: "Confirmed Hotels & TGV Rail Vouchers", required: true, submitted: true, verified: true },
      ],
      feeAmountInr: 14500,
      feePaidInAdvance: true,
      otbRequired: false,
      otbCleared: false,
      travelDate: addDays(now, 32),
      correctionInformedAt: null,
      submissionDate: addDays(now, -5),
      expectedDecisionDate: addDays(now, 10),
      embassyRemarks: "Biometrics completed at VFS New Delhi; application under Embassy review.",
    },
  ];

  for (const visa of visaSeeds) {
    await prisma.visaApplication.upsert({
      where: { applicationRef: visa.applicationRef },
      update: visa,
      create: visa,
    });
  }

  const followUpSeeds = [
    {
      id: "seed-followup-overdue-01",
      leadId: leadsByRef.get("CG-LD-2026-005")!.id,
      assignedToId: visaAgent.id,
      channel: FollowUpChannel.CALL,
      scheduledAt: addHours(now, -4),
      status: FollowUpStatus.PENDING,
      remarks: "Urgent call to Siddharth: inform passport MRZ rescan & PAN required before Dubai 3-4 day SLA closes (<48h flight).",
      outcome: null,
      completedAt: null,
    },
    {
      id: "seed-followup-overdue-02",
      leadId: leadsByRef.get("CG-LD-2026-004")!.id,
      assignedToId: adminUser.id,
      channel: FollowUpChannel.WHATSAPP,
      scheduledAt: addHours(now, -2),
      status: FollowUpStatus.PENDING,
      remarks: "Send revised Bali Ubud pool-villa quote with complimentary airport pickup to close token booking.",
      outcome: null,
      completedAt: null,
    },
    {
      id: "seed-followup-today-03",
      leadId: leadsByRef.get("CG-LD-2026-007")!.id,
      assignedToId: adminUser.id,
      channel: FollowUpChannel.WHATSAPP,
      scheduledAt: addHours(now, 2),
      status: FollowUpStatus.PENDING,
      remarks: "Share Kashmir 6D/5N itinerary PDF and confirm Gulmarg Gondola Phase 1 slot availability.",
      outcome: null,
      completedAt: null,
    },
    {
      id: "seed-followup-upcoming-04",
      leadId: leadsByRef.get("CG-LD-2026-006")!.id,
      assignedToId: visaAgent.id,
      channel: FollowUpChannel.EMAIL,
      scheduledAt: addDays(now, 1),
      status: FollowUpStatus.PENDING,
      remarks: "Check GDRFA blacklist hold portal update and verify supporting passport scan from Fatima.",
      outcome: null,
      completedAt: null,
    },
    {
      id: "seed-followup-completed-05",
      leadId: leadsByRef.get("CG-LD-2026-001")!.id,
      assignedToId: adminUser.id,
      channel: FollowUpChannel.WHATSAPP,
      scheduledAt: addDays(now, -2),
      status: FollowUpStatus.COMPLETED,
      remarks: "Deliver approved Dubai E-Visa PDF & OTB confirmation screenshot on WhatsApp.",
      outcome: "Customer received PDF and verified flight PNR OTB status.",
      completedAt: addDays(now, -2),
    },
  ];

  for (const fu of followUpSeeds) {
    await prisma.followUp.upsert({
      where: { id: fu.id },
      update: fu,
      create: fu,
    });
  }

  const existingEvents = await prisma.crmEvent.count();
  if (existingEvents === 0) {
    await prisma.crmEvent.createMany({
      data: [
        {
          entity: CrmEntity.PACKAGE,
          action: CrmAction.CREATED,
          entityId: dubaiPkg.id,
          title: "Seeded 6 curated domestic & international tour packages",
          detail: "Dubai, Bali, Europe, Kashmir, Kerala, and Ladakh packages ready for quotes.",
          actorName: "System Seed",
        },
        {
          entity: CrmEntity.BOOKING,
          action: CrmAction.CREATED,
          entityId: bookingsByRef.get("CG-BK-2026-001")!.id,
          title: "Confirmed booking CG-BK-2026-001 for Aarav Mehta",
          detail: "Dubai Skyline & Desert Escape (2 travelers, INR 1,09,998 paid).",
          actorName: "Aarif Saifi",
        },
        {
          entity: CrmEntity.VISA,
          action: CrmAction.UPDATED,
          entityId: "CG-VS-2026-001",
          title: "Dubai E-Visa approved & OTB cleared (CG-VS-2026-001)",
          detail: "Issued within 3 working days against 4-day UAE SLA.",
          actorName: "Rohan Verma",
        },
        {
          entity: CrmEntity.VISA,
          action: CrmAction.UPDATED,
          entityId: "CG-VS-2026-002",
          title: "Urgent <48h travel alert on CG-VS-2026-002",
          detail: "Siddharth Malhotra passport MRZ rescan & PAN pending prior to departure.",
          actorName: "Rohan Verma",
        },
        {
          entity: CrmEntity.VISA,
          action: CrmAction.UPDATED,
          entityId: "CG-VS-2026-003",
          title: "Blacklist hold flagged on CG-VS-2026-003",
          detail: "Fatima Al-Mansoor UAE application paused for manual name verification.",
          actorName: "Rohan Verma",
        },
        {
          entity: CrmEntity.LEAD,
          action: CrmAction.CREATED,
          entityId: leadsByRef.get("CG-LD-2026-007")!.id,
          title: "New landing enquiry CG-LD-2026-007 from Rajeshwari Iyer",
          detail: "Kashmir Valley group of 5 requested quote.",
          actorName: "Public Landing Form",
        },
      ],
    });
  }

  console.log("Seed completed:", {
    users: await prisma.user.count(),
    packages: await prisma.tourPackage.count(),
    leads: await prisma.lead.count(),
    followUps: await prisma.followUp.count(),
    visas: await prisma.visaApplication.count(),
    bookings: await prisma.booking.count(),
    events: await prisma.crmEvent.count(),
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
