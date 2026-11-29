"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ArrowUpRight, Lock, Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ChaloLogo, Magnetic } from "@/components/ui/fernly-primitives";
import type { AuthUser } from "@/types/crm";
import { ThemeToggleButton } from "./ThemeToggleButton";

export interface LandingHeaderProps {
  sessionUser: AuthUser | null;
  onStartEnquiry: () => void;
}

const NAV_LINKS = [
  { id: "visa-desk", label: "Visa Desk" },
  { id: "packages", label: "Packages" },
  { id: "policies", label: "Policies" },
  { id: "enquire", label: "Enquire" },
] as const;

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

export function LandingHeader({
  sessionUser,
  onStartEnquiry,
}: LandingHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const prefersReduced = useReducedMotion();

  const handleNavClick = (id: string) => {
    setMobileOpen(false);
    scrollToSection(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--fy-line)] bg-[var(--fy-glass)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--fy-a)] rounded-xl"
        >
          <ChaloLogo size={34} variant="badge" />
          <div className="flex flex-col">
            <span className="text-[15px] font-bold tracking-tight text-[var(--fy-ink)]">
              ChaloGhoomne
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-muted)]">
              Visa &amp; Travel Atelier
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1 rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)]/85 p-1 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                handleNavClick(item.id);
              }}
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--fy-muted)] transition-colors hover:bg-[var(--fy-card)] hover:text-[var(--fy-ink)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggleButton />

          <Link
            href={sessionUser ? "/dashboard" : "/login"}
            title={sessionUser ? "Open Admin CRM" : "Admin Login"}
            className="fy-ghost hidden h-9 px-3.5 text-xs font-semibold sm:inline-flex"
          >
            {sessionUser ? (
              <>
                <span>Open Admin CRM</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-[var(--fy-a)]" strokeWidth={1.75} />
                <span>Admin Portal</span>
              </>
            )}
          </Link>

          <Magnetic className="hidden sm:inline-flex">
            <button
              type="button"
              onClick={onStartEnquiry}
              className="fy-primary h-9 px-4 text-xs sm:text-[13px]"
            >
              <span>Start Visa / Tour Request</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </Magnetic>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="fy-ghost h-9 w-9 p-0 md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-[var(--fy-line)] bg-[var(--fy-card)] md:hidden"
          >
            <div className="space-y-2 px-4 py-4">
              <div className="grid grid-cols-2 gap-2">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(event) => {
                      event.preventDefault();
                      handleNavClick(item.id);
                    }}
                    className="rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-center text-xs font-semibold text-[var(--fy-ink)]"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
              <div className="flex flex-col gap-2 pt-2">
                <Link
                  href={sessionUser ? "/dashboard" : "/login"}
                  onClick={() => setMobileOpen(false)}
                  className="fy-ghost h-10 w-full justify-center text-xs font-semibold"
                >
                  {sessionUser ? "Open Admin CRM" : "Admin Portal"}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onStartEnquiry();
                  }}
                  className="fy-primary h-10 w-full justify-center text-xs font-semibold"
                >
                  <span>Start Visa / Tour Request</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
