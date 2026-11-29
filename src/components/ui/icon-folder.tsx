"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Briefcase,
  Camera,
  ChevronDown,
  FileCheck2,
  Landmark,
  Plane,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { VisaDocumentStatus } from "@/types/crm";
import { StatusPill, type StatusTone } from "./fernly-primitives";

export interface VisaFolderDocument {
  key: string;
  label: string;
  status: VisaDocumentStatus;
  remark?: string;
}

export interface VisaDocumentFolderProps {
  title: string;
  subtitle?: string;
  documents: VisaFolderDocument[];
  interactive?: boolean;
  onToggleDoc?: (key: string) => void;
  defaultOpen?: boolean;
  className?: string;
}

const FALLBACK_ICONS: LucideIcon[] = [
  FileCheck2,
  Camera,
  Plane,
  Landmark,
  Briefcase,
];

function resolveDocumentIcon(key: string, label: string, index: number): LucideIcon {
  const token = `${key} ${label}`.toLowerCase();
  if (/photo|pic|camera|selfie/.test(token)) return Camera;
  if (/flight|ticket|air|itinerary|boarding/.test(token)) return Plane;
  if (/bank|itr|hotel|stay|financial|statement|voucher/.test(token)) return Landmark;
  if (/noc|employ|work|business|company|salary|offer/.test(token)) return Briefcase;
  if (/passport|pan|id|father|visa/.test(token)) return FileCheck2;
  return FALLBACK_ICONS[index % FALLBACK_ICONS.length] ?? FileCheck2;
}

const STATUS_DOT_MAP: Record<VisaDocumentStatus, string> = {
  VERIFIED: "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.18)]",
  RECEIVED: "bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.18)]",
  MISSING: "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.18)]",
};

const STATUS_TONE_MAP: Record<VisaDocumentStatus, StatusTone> = {
  VERIFIED: "success",
  RECEIVED: "warn",
  MISSING: "danger",
};

const STATUS_LABEL_MAP: Record<VisaDocumentStatus, string> = {
  VERIFIED: "Verified",
  RECEIVED: "Received",
  MISSING: "Missing",
};

export function VisaDocumentFolder({
  title,
  subtitle,
  documents,
  interactive = false,
  onToggleDoc,
  defaultOpen = false,
  className,
}: VisaDocumentFolderProps) {
  const prefersReduced = useReducedMotion();
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const [isHovered, setIsHovered] = useState<boolean>(false);

  const fannedDocs = documents.slice(0, 5);
  const verifiedCount = documents.filter((d) => d.status === "VERIFIED").length;
  const receivedCount = documents.filter((d) => d.status === "RECEIVED").length;
  const missingCount = documents.filter((d) => d.status === "MISSING").length;
  const isFanned = isOpen || isHovered;

  const fanCount = fannedDocs.length;
  const centerIndex = (fanCount - 1) / 2;

  return (
    <div className={cn("w-full select-none", className)}>
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        aria-label={`${title} document folder (${verifiedCount} of ${documents.length} verified)`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setIsOpen((prev) => !prev);
          }
        }}
        className="group relative cursor-pointer pt-12 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--fy-a)] rounded-[24px]"
      >
        {/* Top Folder Tab */}
        <div
          aria-hidden="true"
          className="relative z-0 ml-4 h-4 w-28 rounded-t-xl border border-b-0 border-white/10 bg-[var(--fy-900)]"
        />

        {/* Back Folder Plate */}
        <div className="relative rounded-[22px] rounded-tl-none border border-white/10 bg-gradient-to-b from-[var(--fy-900)] to-[var(--fy-950)] px-3 pb-3 pt-4 shadow-[var(--fy-shadow-lg)]">
          {/* Fanned Document Cards inside Pocket */}
          <div className="relative mx-auto h-24 w-full max-w-[360px]">
            {fannedDocs.map((doc, idx) => {
              const Icon = resolveDocumentIcon(doc.key, doc.label, idx);
              const offset = idx - centerIndex;
              const restingRotate = offset * 3.5;
              const restingX = offset * 28;
              const restingY = Math.abs(offset) * 3 - 4;

              const openRotate = offset * 7.5;
              const openX = offset * 48;
              const openY = -26 + Math.abs(offset) * 4;

              return (
                <motion.button
                  key={doc.key}
                  type="button"
                  disabled={!interactive}
                  onClick={(event) => {
                    if (!interactive || !onToggleDoc) return;
                    event.stopPropagation();
                    onToggleDoc(doc.key);
                  }}
                  title={
                    interactive
                      ? `${doc.label} (${STATUS_LABEL_MAP[doc.status]}) — Click to cycle status`
                      : `${doc.label} (${STATUS_LABEL_MAP[doc.status]})`
                  }
                  initial={false}
                  animate={
                    prefersReduced
                      ? undefined
                      : {
                          x: isFanned ? openX : restingX,
                          y: isFanned ? openY : restingY,
                          rotate: isFanned ? openRotate : restingRotate,
                          scale: isFanned ? 1.03 : 0.96,
                        }
                  }
                  whileHover={
                    interactive && !prefersReduced
                      ? { y: openY - 8, scale: 1.08, zIndex: 30 }
                      : undefined
                  }
                  transition={{
                    type: "spring",
                    stiffness: 320,
                    damping: 25,
                    mass: 0.75,
                  }}
                  style={{ zIndex: 10 + idx }}
                  className={cn(
                    "absolute left-1/2 top-2 flex h-24 w-[84px] -translate-x-1/2 flex-col justify-between rounded-2xl border border-[var(--fy-line-strong)] bg-[var(--fy-card)] p-2.5 text-left shadow-[0_8px_20px_-8px_rgba(7,18,12,0.45)] transition-colors",
                    interactive
                      ? "cursor-pointer hover:border-[var(--fy-a)]"
                      : "cursor-default",
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--fy-100)] text-[var(--fy-800)] dark:text-[#b2f2cf]">
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <span
                      aria-label={STATUS_LABEL_MAP[doc.status]}
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        STATUS_DOT_MAP[doc.status],
                      )}
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="line-clamp-2 text-[10px] font-semibold leading-tight text-[var(--fy-ink)]">
                      {doc.label}
                    </div>
                    <div className="h-1 w-8 rounded-full bg-[var(--fy-track)]" />
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Tactile Front Pocket Lip */}
          <motion.div
            animate={
              prefersReduced
                ? undefined
                : {
                    y: isFanned ? 3 : 0,
                  }
            }
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="relative z-20 -mt-5 rounded-[18px] border border-white/15 bg-gradient-to-br from-[var(--fy-700)] via-[var(--fy-800)] to-[var(--fy-950)] px-4 py-3.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_-6px_16px_rgba(0,0,0,0.22)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="truncate text-sm font-bold tracking-tight text-white">
                    {title}
                  </h4>
                </div>
                {subtitle && (
                  <p className="mt-0.5 truncate text-xs text-white/75">
                    {subtitle}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/14 px-2.5 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/15 fy-nums">
                  {verifiedCount}/{documents.length} Verified
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/12 text-white/90 transition-transform duration-200",
                    isOpen && "rotate-180",
                  )}
                >
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-2.5 text-[11px] text-white/80">
              <div className="flex items-center gap-3 fy-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {verifiedCount} Verified
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                  {receivedCount} Received
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-300" />
                  {missingCount} Missing
                </span>
              </div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-white/65">
                {isOpen ? "Hide Checklist" : "Open Folder"}
              </span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Expanded Checklist Tray */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 space-y-1.5 rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)] p-3 shadow-[var(--fy-shadow)]">
              {documents.map((doc, idx) => {
                const Icon = resolveDocumentIcon(doc.key, doc.label, idx);
                const RowTag = interactive && onToggleDoc ? "button" : "div";

                return (
                  <RowTag
                    key={doc.key}
                    {...(interactive && onToggleDoc
                      ? {
                          type: "button" as const,
                          onClick: () => onToggleDoc(doc.key),
                        }
                      : {})}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)]/70 px-3 py-2 text-left transition-colors",
                      interactive &&
                        onToggleDoc &&
                        "cursor-pointer hover:border-[var(--fy-line-strong)] hover:bg-[var(--fy-card)]",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--fy-card)] text-[var(--fy-700)] ring-1 ring-[var(--fy-line)] dark:text-[#98e8be]">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--fy-ink)]">
                          {doc.label}
                        </div>
                        {doc.remark && (
                          <div className="mt-0.5 truncate text-[11px] text-[var(--fy-muted)]">
                            {doc.remark}
                          </div>
                        )}
                      </div>
                    </div>

                    <StatusPill tone={STATUS_TONE_MAP[doc.status]} dot>
                      {STATUS_LABEL_MAP[doc.status]}
                    </StatusPill>
                  </RowTag>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
