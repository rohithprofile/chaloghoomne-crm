"use client";

import { useState } from "react";
import type { AuthUser, InquiryTypeVal } from "@/types/crm";
import { EnquiryBuilder } from "./EnquiryBuilder";
import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";
import { PackageShowcase } from "./PackageShowcase";
import { PolicyComplianceStrip } from "./PolicyComplianceStrip";
import { LandingFooter } from "./LandingFooter";
import { LandingChatWidget } from "./LandingChatWidget";
import type { PublicTourPackage } from "./types";
import { useLandingTheme } from "./useLandingTheme";

export interface LandingExperienceProps {
  packages: PublicTourPackage[];
  sessionUser: AuthUser | null;
}

function scrollToEnquireSection() {
  const target = document.getElementById("enquire");
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

export function LandingExperience({
  packages,
  sessionUser,
}: LandingExperienceProps) {
  const { isDark } = useLandingTheme();

  const [inquiryType, setInquiryType] =
    useState<InquiryTypeVal>("VISA_AND_PACKAGE");
  const [packageId, setPackageId] = useState<string>("");
  const [destinationInterest, setDestinationInterest] = useState<string>("");

  const handleSelectPackage = (pkg: PublicTourPackage) => {
    setPackageId(pkg.id);
    setDestinationInterest(`${pkg.destination}, ${pkg.country}`);
    setInquiryType(pkg.visaRequired ? "VISA_AND_PACKAGE" : "TOUR_PACKAGE");
    scrollToEnquireSection();
  };

  const handlePackageDropdownChange = (nextPackageId: string) => {
    setPackageId(nextPackageId);
    if (!nextPackageId) {
      return;
    }
    const matched = packages.find((p) => p.id === nextPackageId);
    if (matched) {
      setDestinationInterest(`${matched.destination}, ${matched.country}`);
      setInquiryType(matched.visaRequired ? "VISA_AND_PACKAGE" : "TOUR_PACKAGE");
    }
  };

  const handleStartVisaOnly = () => {
    setInquiryType("VISA_ONLY");
    setPackageId("");
    setDestinationInterest((current) =>
      current.trim() ? current : "Dubai 30D Tourist E-Visa (UAE)",
    );
    scrollToEnquireSection();
  };

  return (
    <div
      className={`fy-root min-h-[100dvh] bg-[var(--fy-canvas)] text-[var(--fy-ink)] ${
        isDark ? "fy-dark" : ""
      }`}
    >
      <LandingHeader
        sessionUser={sessionUser}
        onStartEnquiry={scrollToEnquireSection}
      />
      <main>
        <LandingHero
          packageCount={packages.length}
          sessionUser={sessionUser}
          onStartEnquiry={scrollToEnquireSection}
          onStartVisaOnly={handleStartVisaOnly}
        />
        <PackageShowcase
          packages={packages}
          selectedPackageId={packageId}
          onSelectPackage={handleSelectPackage}
        />
        <EnquiryBuilder
          packages={packages}
          inquiryType={inquiryType}
          onInquiryTypeChange={setInquiryType}
          packageId={packageId}
          onPackageChange={handlePackageDropdownChange}
          destinationInterest={destinationInterest}
          onDestinationInterestChange={setDestinationInterest}
        />
        <PolicyComplianceStrip />
      </main>
      <LandingFooter />
      <LandingChatWidget
        packages={packages}
        onSelectPackage={handleSelectPackage}
        onStartVisaOnly={handleStartVisaOnly}
        onStartEnquiry={scrollToEnquireSection}
      />
    </div>
  );
}
