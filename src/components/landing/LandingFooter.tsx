"use client";

import {
  ArrowUpRight,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import Link from "next/link";
import { ChaloLogo } from "@/components/ui/fernly-primitives";

const QUICK_LINKS = [
  { label: "Tour Packages", href: "#packages" },
  { label: "Visa Desk", href: "#visa-desk" },
  { label: "Submit Enquiry", href: "#enquire" },
  { label: "Policies", href: "#policies" },
] as const;

const CRM_LINKS = [
  { label: "Admin Login", href: "/login" },
  { label: "Setup & Bootstrap", href: "/setup" },
] as const;

export function LandingFooter() {
  return (
    <footer className="border-t border-[var(--fy-line)] bg-[var(--fy-panel)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4 sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <ChaloLogo size={30} variant="badge" />
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-tight text-[var(--fy-ink)]">
                  ChaloGhoomne
                </span>
                <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-muted)]">
                  Visa & Travel Atelier
                </span>
              </div>
            </Link>
            <p className="text-xs leading-relaxed text-[var(--fy-muted)]">
              Express visas and curated holiday packages for travel agents
              and direct clients. Tracking every application in real time
              from our Shahpur Jat desk.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--fy-a)]">
              Explore
            </h3>
            <ul className="space-y-2">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      document
                        .getElementById(link.href.slice(1))
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="text-xs text-[var(--fy-muted)] transition-colors hover:text-[var(--fy-ink)]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              {CRM_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex items-center gap-1 text-xs text-[var(--fy-muted)] transition-colors hover:text-[var(--fy-ink)]"
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--fy-a)]">
              Contact
            </h3>
            <ul className="space-y-2.5">
              <li className="flex items-start gap-2">
                <MapPin
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                  strokeWidth={1.75}
                />
                <span className="text-xs leading-relaxed text-[var(--fy-muted)]">
                  125th, 2nd Floor, Shahpur Jat,
                  <br />
                  Siri Fort, Near UCO Bank,
                  <br />
                  New Delhi — 110049
                </span>
              </li>
              <li>
                <a
                  href="tel:+919555535252"
                  className="inline-flex items-center gap-2 text-xs text-[var(--fy-muted)] transition-colors hover:text-[var(--fy-ink)]"
                >
                  <Phone className="h-3.5 w-3.5 text-[var(--fy-a)]" strokeWidth={1.75} />
                  <span>+91 95555 35252</span>
                </a>
              </li>
              <li>
                <a
                  href="https://wa.me/919555535252"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs text-[var(--fy-muted)] transition-colors hover:text-[var(--fy-ink)]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-500" strokeWidth={1.75} />
                  <span>WhatsApp</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:b2b@chaloghoomne.com"
                  className="inline-flex items-center gap-2 text-xs text-[var(--fy-muted)] transition-colors hover:text-[var(--fy-ink)]"
                >
                  <Mail className="h-3.5 w-3.5 text-[var(--fy-a)]" strokeWidth={1.75} />
                  <span>b2b@chaloghoomne.com</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Tech Stack */}
          <div>
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--fy-a)]">
              Technology
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Next.js 16",
                "React 19",
                "TypeScript",
                "PostgreSQL 18",
                "Prisma",
                "Gemini AI",
                "Tailwind v4",
                "SSE Real-time",
              ].map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] px-2.5 py-1 text-[10px] font-medium text-[var(--fy-muted)]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--fy-line)] pt-6 sm:flex-row">
          <p className="text-[11px] text-[var(--fy-soft)]">
            © {new Date().getFullYear()} Trip Factory Pvt. Ltd. (ChaloGhoomne). All rights reserved.
          </p>
          <p className="text-[10px] text-[var(--fy-soft)]">
            &quot;Think about the future and never think about the short term profit.&quot;
          </p>
        </div>
      </div>
    </footer>
  );
}
