"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card, CardTitle, CountUp } from "./fernly-primitives";

/* -------------------------------------------------------------------------- */
/* BarsCard: Animated Pill Bars + Hatched Planned Bars + Floating .fy-stem    */
/* -------------------------------------------------------------------------- */

export type BarKind = "plan" | "mid" | "light" | "dark";

export interface BarDatum {
  label: string;
  full: string;
  value: number;
  kind: BarKind;
}

export interface BarsCardProps {
  data: BarDatum[];
  title: string;
  subtitle?: string;
  valueFormatter?: (value: number) => string;
  action?: ReactNode;
  onSelect?: (item: BarDatum, index: number) => void;
  className?: string;
}

const BAR_KIND_STYLES: Record<BarKind, string> = {
  dark: "bg-[var(--fy-800)] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]",
  mid: "bg-[var(--fy-500)] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]",
  light: "bg-[var(--fy-300)] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]",
  plan: "fy-hatch border border-[var(--fy-line-strong)]",
};

export function BarsCard({
  data,
  title,
  subtitle,
  valueFormatter = (v) => v.toLocaleString("en-IN"),
  action,
  onSelect,
  className,
}: BarsCardProps) {
  const prefersReduced = useReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  const maxValue = Math.max(1, ...data.map((d) => (d.value > 0 ? d.value : 0)));
  const activeIdx =
    hoveredIdx ??
    pinnedIdx ??
    (data.length > 0
      ? data.reduce(
          (best, item, idx) =>
            item.value > (data[best]?.value ?? -1) ? idx : best,
          0,
        )
      : null);

  return (
    <Card className={cn("flex flex-col justify-between gap-4", className)}>
      <CardTitle title={title} subtitle={subtitle} action={action} />

      <div className="relative pt-10">
        {data.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-[var(--fy-line)] text-xs text-[var(--fy-muted)]">
            No pipeline metrics available yet.
          </div>
        ) : (
          <div
            className="grid items-end gap-2 sm:gap-3"
            style={{
              gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
            }}
          >
            {data.map((item, idx) => {
              const isActive = activeIdx === idx;
              const pct =
                item.value > 0
                  ? Math.max(12, Math.round((item.value / maxValue) * 100))
                  : 6;

              return (
                <div
                  key={`${item.label}-${idx}`}
                  className="group relative flex flex-col items-center gap-2"
                >
                  {isActive && (
                    <motion.div
                      initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16 }}
                      className="fy-stem pointer-events-none absolute -top-10 z-20 whitespace-nowrap rounded-full border border-white/10 bg-[var(--fy-950)] px-2.5 py-1 text-[11px] font-medium text-white"
                    >
                      <span className="opacity-80">{item.full}: </span>
                      <span className="font-semibold fy-nums">
                        {valueFormatter(item.value)}
                      </span>
                    </motion.div>
                  )}

                  <button
                    type="button"
                    aria-label={`${item.full}: ${valueFormatter(item.value)}`}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    onClick={() => {
                      setPinnedIdx((prev) => (prev === idx ? null : idx));
                      onSelect?.(item, idx);
                    }}
                    className="relative flex h-40 w-full cursor-pointer items-end justify-center rounded-2xl bg-[var(--fy-panel)]/70 p-1.5 transition-colors hover:bg-[var(--fy-panel)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fy-a)]"
                  >
                    <motion.div
                      initial={prefersReduced ? false : { height: 0 }}
                      animate={{ height: `${pct}%` }}
                      transition={{
                        duration: 0.55,
                        delay: idx * 0.045,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className={cn(
                        "w-full max-w-[34px] rounded-full transition-transform duration-150",
                        BAR_KIND_STYLES[item.kind],
                        isActive && "scale-[1.03]",
                      )}
                    />
                  </button>

                  <span
                    className={cn(
                      "truncate text-[11px] font-medium tracking-tight transition-colors",
                      isActive
                        ? "font-semibold text-[var(--fy-ink)]"
                        : "text-[var(--fy-muted)]",
                    )}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--fy-line)] pt-3 text-[11px] text-[var(--fy-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--fy-800)]" />
          Booked / Peak
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--fy-500)]" />
          Active
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="fy-sw-hatch h-2.5 w-2.5 rounded-full" />
          Planned / Queue
        </span>
      </div>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Gauge: Semi-Circular SVG Completion & SLA Progress Gauge                   */
/* -------------------------------------------------------------------------- */

export interface GaugeProps {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  centerLabel?: string;
  title?: string;
  subtitle?: string;
  completedLabel?: string;
  inProgressLabel?: string;
  pendingLabel?: string;
  className?: string;
}

export function Gauge({
  total,
  completed,
  inProgress,
  pending,
  centerLabel = "Completed",
  title = "Completion Velocity",
  subtitle,
  completedLabel = "Completed",
  inProgressLabel = "In Progress",
  pendingLabel = "Pending",
  className,
}: GaugeProps) {
  const prefersReduced = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const hatchId = `fy-gauge-hatch-${uid}`;

  const safeCompleted = Math.max(0, completed);
  const safeInProgress = Math.max(0, inProgress);
  const safePending = Math.max(0, pending);
  const safeTotal = Math.max(
    1,
    total,
    safeCompleted + safeInProgress + safePending,
  );

  const completedPct = Math.min(100, (safeCompleted / safeTotal) * 100);
  const activeSpanPct = Math.min(
    100,
    ((safeCompleted + safeInProgress) / safeTotal) * 100,
  );
  const pendingSpanPct = Math.min(
    100,
    ((safeCompleted + safeInProgress + safePending) / safeTotal) * 100,
  );
  const headlinePct = Math.round(completedPct);

  // Semicircle path from left (26, 128) to right (234, 128) with radius 104
  const arcPath = "M 26 128 A 104 104 0 0 1 234 128";

  return (
    <Card className={cn("flex flex-col justify-between gap-4", className)}>
      <CardTitle title={title} subtitle={subtitle} />

      <div className="relative mx-auto flex w-full max-w-[260px] flex-col items-center">
        <svg
          viewBox="0 0 260 148"
          className="w-full overflow-visible"
          role="img"
          aria-label={`${title}: ${headlinePct}% ${centerLabel}`}
        >
          <defs>
            <pattern
              id={hatchId}
              patternUnits="userSpaceOnUse"
              width="7"
              height="7"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="7"
                stroke="var(--fy-hatch-line)"
                strokeWidth="2.2"
              />
            </pattern>
          </defs>

          {/* Base track */}
          <path
            d={arcPath}
            fill="none"
            stroke="var(--fy-track)"
            strokeWidth="22"
            strokeLinecap="round"
            pathLength={100}
          />

          {/* Pending diagonal hatch span */}
          {pendingSpanPct > 0 && (
            <motion.path
              d={arcPath}
              fill="none"
              stroke={`url(#${hatchId})`}
              strokeWidth="22"
              strokeLinecap="round"
              pathLength={100}
              initial={
                prefersReduced
                  ? false
                  : { strokeDasharray: "0 100" }
              }
              animate={{
                strokeDasharray: `${pendingSpanPct} ${100 - pendingSpanPct}`,
              }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {/* In-progress span */}
          {activeSpanPct > 0 && (
            <motion.path
              d={arcPath}
              fill="none"
              stroke="var(--fy-400)"
              strokeWidth="22"
              strokeLinecap="round"
              pathLength={100}
              initial={
                prefersReduced
                  ? false
                  : { strokeDasharray: "0 100" }
              }
              animate={{
                strokeDasharray: `${activeSpanPct} ${100 - activeSpanPct}`,
              }}
              transition={{ duration: 0.75, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {/* Completed primary emerald span */}
          {completedPct > 0 && (
            <motion.path
              d={arcPath}
              fill="none"
              stroke="var(--fy-a)"
              strokeWidth="22"
              strokeLinecap="round"
              pathLength={100}
              initial={
                prefersReduced
                  ? false
                  : { strokeDasharray: "0 100" }
              }
              animate={{
                strokeDasharray: `${completedPct} ${100 - completedPct}`,
              }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center text-center">
          <div className="text-3xl font-extrabold tracking-tight text-[var(--fy-ink)]">
            <CountUp value={headlinePct} suffix="%" />
          </div>
          <span className="mt-0.5 text-xs font-medium text-[var(--fy-muted)]">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-[var(--fy-line)] pt-3 text-center">
        <div className="rounded-xl bg-[var(--fy-panel)] px-2 py-2">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--fy-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--fy-a)]" />
            <span className="truncate">{completedLabel}</span>
          </div>
          <div className="mt-0.5 text-sm font-bold text-[var(--fy-ink)] fy-nums">
            {safeCompleted}
          </div>
        </div>

        <div className="rounded-xl bg-[var(--fy-panel)] px-2 py-2">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--fy-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--fy-400)]" />
            <span className="truncate">{inProgressLabel}</span>
          </div>
          <div className="mt-0.5 text-sm font-bold text-[var(--fy-ink)] fy-nums">
            {safeInProgress}
          </div>
        </div>

        <div className="rounded-xl bg-[var(--fy-panel)] px-2 py-2">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--fy-muted)]">
            <span className="fy-sw-hatch h-2 w-2 rounded-full" />
            <span className="truncate">{pendingLabel}</span>
          </div>
          <div className="mt-0.5 text-sm font-bold text-[var(--fy-ink)] fy-nums">
            {safePending}
          </div>
        </div>
      </div>
    </Card>
  );
}
