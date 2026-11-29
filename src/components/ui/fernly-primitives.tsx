"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { Check, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Brand Mark: ChaloLogo                                                      */
/* -------------------------------------------------------------------------- */

export interface ChaloLogoProps {
  size?: number;
  variant?: "badge" | "mark";
  className?: string;
}

export function ChaloLogo({
  size = 32,
  variant = "mark",
  className,
}: ChaloLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {variant === "badge" ? (
        <rect
          x="1.5"
          y="1.5"
          width="29"
          height="29"
          rx="8.5"
          fill="var(--fy-a)"
        />
      ) : (
        <rect
          x="1.75"
          y="1.75"
          width="28.5"
          height="28.5"
          rx="8.25"
          stroke="currentColor"
          strokeWidth="1.75"
          opacity="0.92"
        />
      )}
      <circle
        cx="16"
        cy="16"
        r="7.75"
        stroke={variant === "badge" ? "#ffffff" : "currentColor"}
        strokeWidth="1.5"
        opacity={variant === "badge" ? 0.35 : 0.28}
      />
      <path
        d="M9.5 18.75C12.5 13.75 17.1 10.6 22.8 9.2C21.9 14.9 18.8 19.6 13.6 22.5C11.9 21.6 10.4 20.3 9.5 18.75Z"
        stroke={variant === "badge" ? "#ffffff" : "currentColor"}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 20.6C14.1 17.5 17.2 14.8 21.2 12.6"
        stroke={variant === "badge" ? "#ffffff" : "currentColor"}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle
        cx="22.4"
        cy="9.6"
        r="1.65"
        fill={variant === "badge" ? "#ffffff" : "currentColor"}
      />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatars & Stacks                                                           */
/* -------------------------------------------------------------------------- */

const AVATAR_TONES = {
  accent: "bg-[var(--fy-100)] text-[var(--fy-900)] ring-[var(--fy-200)]",
  emerald: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 ring-emerald-500/20",
  ocean: "bg-sky-500/15 text-sky-800 dark:text-sky-200 ring-sky-500/20",
  amber: "bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-amber-500/20",
  rose: "bg-rose-500/15 text-rose-800 dark:text-rose-200 ring-rose-500/20",
  slate: "bg-stone-500/15 text-stone-800 dark:text-stone-200 ring-stone-500/20",
} as const;

type AvatarTone = keyof typeof AVATAR_TONES;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickToneFromName(name: string): AvatarTone {
  const tones: AvatarTone[] = ["accent", "emerald", "ocean", "amber", "slate"];
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) {
    sum += name.charCodeAt(i);
  }
  return tones[sum % tones.length] ?? "accent";
}

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | number;
  tone?: AvatarTone;
  status?: "online" | "busy" | "offline";
  ring?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 24,
  sm: 30,
  md: 36,
  lg: 44,
} as const;

export function Avatar({
  name,
  src,
  size = "md",
  tone,
  status,
  ring = false,
  className,
}: AvatarProps) {
  const px = typeof size === "number" ? size : SIZE_MAP[size];
  const resolvedTone = tone ?? pickToneFromName(name);
  const fontSize = Math.max(10, Math.round(px * 0.36));

  return (
    <span
      style={{ width: px, height: px, fontSize }}
      title={name}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-semibold tracking-tight",
        AVATAR_TONES[resolvedTone],
        ring && "ring-2 ring-[var(--fy-card)]",
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
      {status && (
        <span
          aria-label={status}
          className={cn(
            "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--fy-card)]",
            status === "online" && "bg-emerald-500",
            status === "busy" && "bg-amber-500",
            status === "offline" && "bg-stone-400",
          )}
        />
      )}
    </span>
  );
}

export interface StackMember {
  name: string;
  src?: string | null;
  role?: string;
}

export interface StackProps {
  items?: StackMember[];
  max?: number;
  size?: "xs" | "sm" | "md";
  children?: ReactNode;
  className?: string;
}

export function Stack({
  items,
  max = 4,
  size = "sm",
  children,
  className,
}: StackProps) {
  if (!items) {
    return (
      <div className={cn("flex items-center -space-x-2", className)}>
        {children}
      </div>
    );
  }

  const visible = items.slice(0, max);
  const overflow = Math.max(0, items.length - visible.length);
  const px = SIZE_MAP[size];

  return (
    <div className={cn("flex items-center -space-x-2", className)}>
      {visible.map((member, index) => (
        <Avatar
          key={`${member.name}-${index}`}
          name={member.name}
          src={member.src}
          size={size}
          ring
        />
      ))}
      {overflow > 0 && (
        <span
          style={{ width: px, height: px }}
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--fy-panel)] text-[11px] font-semibold text-[var(--fy-muted)] ring-2 ring-[var(--fy-card)] fy-nums"
        >
          +{overflow}
        </span>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Typographic Motion & Callouts                                              */
/* -------------------------------------------------------------------------- */

export interface HighlightProps {
  children: ReactNode;
  tone?: "accent" | "soft" | "warn";
  className?: string;
}

export function Highlight({
  children,
  tone = "accent",
  className,
}: HighlightProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 font-semibold",
        tone === "accent" &&
          "bg-[var(--fy-100)] text-[var(--fy-900)] dark:text-[#d8f6e5]",
        tone === "soft" && "bg-[var(--fy-panel)] text-[var(--fy-ink)]",
        tone === "warn" && "bg-[var(--fy-warn-bg)] text-[var(--fy-warn-fg)]",
        className,
      )}
    >
      {children}
    </span>
  );
}

export interface MagneticProps {
  children: ReactNode;
  strength?: number;
  disabled?: boolean;
  className?: string;
}

export function Magnetic({
  children,
  strength = 6,
  disabled = false,
  className,
}: MagneticProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 24, mass: 0.5 });
  const springY = useSpring(y, { stiffness: 320, damping: 24, mass: 0.5 });

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (disabled || prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;
    x.set(relX * strength * 2);
    y.set(relY * strength * 2);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      style={prefersReduced ? undefined : { x: springX, y: springY }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn("inline-flex", className)}
    >
      {children}
    </motion.div>
  );
}

export interface RiseTitleProps {
  children: ReactNode;
  as?: "h1" | "h2" | "h3" | "div" | "p";
  delay?: number;
  className?: string;
}

export function RiseTitle({
  children,
  as = "h2",
  delay = 0,
  className,
}: RiseTitleProps) {
  const prefersReduced = useReducedMotion();
  const Component = motion[as];

  return (
    <Component
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={cn("tracking-tight text-[var(--fy-ink)]", className)}
    >
      {children}
    </Component>
  );
}

export interface ViewHeadProps {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function ViewHead({
  title,
  subtitle,
  eyebrow,
  actions,
  right,
  className,
}: ViewHeadProps) {
  const trailing = actions ?? right;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow && (
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-muted)]">
            {eyebrow}
          </div>
        )}
        <RiseTitle
          as="h1"
          className="text-2xl font-bold leading-tight sm:text-[1.75rem]"
        >
          {title}
        </RiseTitle>
        {subtitle && (
          <p className="max-w-2xl text-sm text-[var(--fy-muted)]">{subtitle}</p>
        )}
      </div>
      {trailing && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {trailing}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Animated Counters: useCountUp, CountUp, Digit                              */
/* -------------------------------------------------------------------------- */

export interface UseCountUpOptions {
  durationMs?: number;
  decimals?: number;
}

export function useCountUp(
  target: number,
  options: UseCountUpOptions = {},
): number {
  const { durationMs = 680, decimals = 0 } = options;
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(target);
  const previousRef = useRef<number>(target);

  useEffect(() => {
    const safeTarget = Number.isFinite(target) ? target : 0;
    if (prefersReduced) {
      previousRef.current = safeTarget;
      return;
    }

    const startValue = previousRef.current;
    if (startValue === safeTarget) {
      return;
    }

    let rafId = 0;
    let startTime = 0;
    const factor = 10 ** decimals;

    const tick = (now: number) => {
      if (startTime === 0) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / Math.max(1, durationMs));
      const eased = 1 - (1 - progress) ** 3;
      const next =
        Math.round((startValue + (safeTarget - startValue) * eased) * factor) /
        factor;
      setDisplay(next);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        previousRef.current = safeTarget;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      previousRef.current = safeTarget;
    };
  }, [target, durationMs, decimals, prefersReduced]);

  return prefersReduced ? target : display;
}

export interface CountUpProps {
  value: number;
  durationMs?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  format?: (val: number) => string;
  className?: string;
}

export function CountUp({
  value,
  durationMs = 680,
  decimals = 0,
  prefix = "",
  suffix = "",
  format,
  className,
}: CountUpProps) {
  const animated = useCountUp(value, { durationMs, decimals });
  const text = format
    ? format(animated)
    : `${prefix}${animated.toLocaleString("en-IN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;

  return <span className={cn("fy-nums", className)}>{text}</span>;
}

export interface DigitProps {
  value: string | number;
  label?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const DIGIT_SIZE_CLASSES = {
  sm: "text-base font-semibold",
  md: "text-xl font-bold",
  lg: "text-3xl font-bold",
  xl: "text-4xl font-extrabold",
} as const;

export function Digit({
  value,
  label,
  size = "lg",
  className,
}: DigitProps) {
  const prefersReduced = useReducedMotion();
  const strValue = String(value);

  return (
    <div className={cn("inline-flex flex-col", className)}>
      <div className="relative inline-flex overflow-hidden leading-none">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={strValue}
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={cn(
              "fy-nums tracking-tight text-current",
              DIGIT_SIZE_CLASSES[size],
            )}
          >
            {strValue}
          </motion.span>
        </AnimatePresence>
      </div>
      {label && (
        <span className="mt-1 text-xs font-medium text-[var(--fy-muted)]">
          {label}
        </span>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Cards & Headers                                                            */
/* -------------------------------------------------------------------------- */

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "panel" | "hero" | "interactive";
  padding?: "none" | "sm" | "md" | "lg";
}

const CARD_PADDING = {
  none: "",
  sm: "p-3.5",
  md: "p-5",
  lg: "p-6 sm:p-7",
} as const;

export function Card({
  variant = "default",
  padding = "md",
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[20px] border border-[var(--fy-line)] transition-colors duration-200",
        variant === "default" &&
          "bg-[var(--fy-card)] shadow-[var(--fy-shadow)]",
        variant === "panel" && "bg-[var(--fy-panel)]",
        variant === "interactive" &&
          "bg-[var(--fy-card)] shadow-[var(--fy-shadow)] hover:border-[var(--fy-line-strong)] hover:bg-[var(--fy-card-hover)]",
        variant === "hero" && "fy-hero fy-swirl border-transparent",
        CARD_PADDING[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardTitleProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function CardTitle({
  title,
  subtitle,
  icon,
  action,
  right,
  className,
}: CardTitleProps) {
  const trailing = action ?? right;

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && (
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--fy-100)] text-[var(--fy-700)] dark:text-[#98e8be]">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold tracking-tight text-[var(--fy-ink)]">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--fy-muted)]">{subtitle}</p>
          )}
        </div>
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Chips & StatusPills                                                        */
/* -------------------------------------------------------------------------- */

export interface ChipProps {
  children: ReactNode;
  active?: boolean;
  icon?: ReactNode;
  count?: number;
  onClick?: () => void;
  onRemove?: () => void;
  size?: "sm" | "md";
  className?: string;
}

export function Chip({
  children,
  active = false,
  icon,
  count,
  onClick,
  onRemove,
  size = "md",
  className,
}: ChipProps) {
  const baseClass = cn(
    "fy-chip",
    size === "sm" && "px-2 py-0.5 text-[11px]",
    onClick && "cursor-pointer hover:border-[var(--fy-line-strong)]",
    className,
  );

  const inner = (
    <>
      {icon && <span className="shrink-0 opacity-85">{icon}</span>}
      <span>{children}</span>
      {typeof count === "number" && (
        <span className="rounded-full bg-[var(--fy-card)] px-1.5 py-0.2 text-[10px] font-semibold text-[var(--fy-muted)] fy-nums">
          {count}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          aria-label="Remove item"
          className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
        >
          <X className="h-2.5 w-2.5" strokeWidth={1.75} />
        </button>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        data-active={active ? "true" : "false"}
        onClick={onClick}
        className={baseClass}
      >
        {inner}
      </button>
    );
  }

  return (
    <span data-active={active ? "true" : "false"} className={baseClass}>
      {inner}
    </span>
  );
}

export type StatusTone = "success" | "warn" | "danger" | "info" | "neutral";

const STATUS_TONE_CLASSES: Record<StatusTone, string> = {
  success:
    "bg-[var(--fy-success-bg)] text-[var(--fy-success-fg)] shadow-[inset_0_0_0_1px_var(--fy-success-bd)]",
  warn: "bg-[var(--fy-warn-bg)] text-[var(--fy-warn-fg)] shadow-[inset_0_0_0_1px_var(--fy-warn-bd)]",
  danger:
    "bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)] shadow-[inset_0_0_0_1px_var(--fy-danger-bd)]",
  info: "bg-[var(--fy-info-bg)] text-[var(--fy-info-fg)] shadow-[inset_0_0_0_1px_var(--fy-info-bd)]",
  neutral:
    "bg-[var(--fy-neutral-bg)] text-[var(--fy-neutral-fg)] shadow-[inset_0_0_0_1px_var(--fy-neutral-bd)]",
};

const STATUS_DOT_CLASSES: Record<StatusTone, string> = {
  success: "bg-emerald-600 dark:bg-emerald-400",
  warn: "bg-amber-600 dark:bg-amber-400",
  danger: "bg-rose-600 dark:bg-rose-400",
  info: "bg-blue-600 dark:bg-blue-400",
  neutral: "bg-stone-500 dark:bg-stone-400",
};

export interface StatusPillProps {
  children: ReactNode;
  tone?: StatusTone;
  dot?: boolean;
  icon?: ReactNode;
  className?: string;
}

export function StatusPill({
  children,
  tone = "neutral",
  dot = false,
  icon,
  className,
}: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap fy-nums",
        STATUS_TONE_CLASSES[tone],
        className,
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT_CLASSES[tone])}
        />
      )}
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Interactive Controls: Seg, Radios, Switch                                  */
/* -------------------------------------------------------------------------- */

export interface SegOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SegProps<T extends string> {
  options: SegOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}

export function Seg<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = "md",
  fullWidth = false,
  className,
}: SegProps<T>) {
  const autoId = useId();
  const pillId = layoutId ?? `seg-${autoId}`;

  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] p-1",
        fullWidth && "w-full",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors cursor-pointer",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-[13px]",
              fullWidth && "flex-1",
              active
                ? "text-[var(--fy-ink)]"
                : "text-[var(--fy-muted)] hover:text-[var(--fy-ink)]",
              opt.disabled && "cursor-not-allowed opacity-45",
            )}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[var(--fy-card)] shadow-[0_1px_3px_rgba(14,22,17,0.08)] ring-1 ring-[var(--fy-line)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon && <span className="shrink-0">{opt.icon}</span>}
              <span>{opt.label}</span>
              {typeof opt.count === "number" && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 text-[10px] font-semibold fy-nums",
                    active
                      ? "bg-[var(--fy-100)] text-[var(--fy-900)] dark:text-[#d8f6e5]"
                      : "bg-[var(--fy-card)] text-[var(--fy-muted)]",
                  )}
                >
                  {opt.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface RadioOption<T extends string> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
}

export interface RadiosProps<T extends string> {
  options: RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  name?: string;
  orientation?: "horizontal" | "vertical";
  className?: string;
}

export function Radios<T extends string>({
  options,
  value,
  onChange,
  name,
  orientation = "vertical",
  className,
}: RadiosProps<T>) {
  const autoName = useId();
  const groupName = name ?? `radios-${autoName}`;

  return (
    <div
      role="radiogroup"
      aria-label={groupName}
      className={cn(
        "grid gap-2",
        orientation === "horizontal"
          ? "grid-cols-1 sm:grid-cols-2"
          : "grid-cols-1",
        className,
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex items-start gap-3 rounded-2xl border p-3 text-left transition-all cursor-pointer",
              selected
                ? "border-[var(--fy-a)] bg-[var(--fy-100)]/60 shadow-[inset_0_0_0_1px_var(--fy-a)]"
                : "border-[var(--fy-line)] bg-[var(--fy-card)] hover:border-[var(--fy-line-strong)]",
              opt.disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                selected
                  ? "border-[var(--fy-a)] bg-[var(--fy-a)] text-white"
                  : "border-[var(--fy-line-strong)] bg-[var(--fy-panel)]",
              )}
            >
              {selected && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--fy-ink)]">
                  {opt.label}
                </span>
                {opt.badge}
              </span>
              {opt.description && (
                <span className="mt-0.5 block text-xs text-[var(--fy-muted)]">
                  {opt.description}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  className?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  size = "md",
  id,
  className,
}: SwitchProps) {
  const autoId = useId();
  const switchId = id ?? `switch-${autoId}`;
  const isSmall = size === "sm";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fy-a)]",
          isSmall ? "h-5 w-9" : "h-6 w-11",
          checked ? "bg-[var(--fy-a)]" : "bg-[var(--fy-track)]",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className={cn(
            "block rounded-full bg-white shadow-sm",
            isSmall ? "h-4 w-4" : "h-5 w-5",
            checked
              ? isSmall
                ? "translate-x-4"
                : "translate-x-5"
              : "translate-x-0",
          )}
        />
      </button>
      {(label || description) && (
        <label
          htmlFor={switchId}
          className={cn(
            "select-none",
            disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
          )}
        >
          {label && (
            <span className="block text-sm font-medium text-[var(--fy-ink)]">
              {label}
            </span>
          )}
          {description && (
            <span className="block text-xs text-[var(--fy-muted)]">
              {description}
            </span>
          )}
        </label>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ModalDialog                                                                */
/* -------------------------------------------------------------------------- */

const MODAL_WIDTH_CLASSES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  "2xl": "max-w-5xl",
} as const;

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: keyof typeof MODAL_WIDTH_CLASSES;
  className?: string;
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = "md",
  className,
}: ModalDialogProps) {
  const prefersReduced = useReducedMotion();
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
        >
          <motion.div
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[3px]"
          />

          <motion.div
            initial={
              prefersReduced ? false : { opacity: 0, scale: 0.97, y: 10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReduced ? undefined : { opacity: 0, scale: 0.97, y: 8 }
            }
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-[22px] border border-[var(--fy-line-strong)] bg-[var(--fy-card)] shadow-[var(--fy-shadow-lg)]",
              MODAL_WIDTH_CLASSES[maxWidth],
              className,
            )}
          >
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-4 border-b border-[var(--fy-line)] px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  {title && (
                    <h2
                      id={titleId}
                      className="text-lg font-bold tracking-tight text-[var(--fy-ink)]"
                    >
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="mt-0.5 text-xs text-[var(--fy-muted)]">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] text-[var(--fy-muted)] transition-colors hover:text-[var(--fy-ink)] cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            )}

            <div className="fy-scroll flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {children}
            </div>

            {footer && (
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--fy-line)] bg-[var(--fy-panel)]/70 px-5 py-3.5 sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
