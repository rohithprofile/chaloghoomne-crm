"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  FileCheck2,
  Loader2,
  Lock,
  Radio,
  Sparkles,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Card,
  ChaloLogo,
  Magnetic,
  RiseTitle,
  StatusPill,
} from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import type { AuthUser } from "@/types/crm";
import { ThemeToggleButton } from "./ThemeToggleButton";
import { useLandingTheme } from "./useLandingTheme";

export interface LoginClientProps {
  nextPath: string;
  existingUser: AuthUser | null;
}

interface LoginApiResponse {
  user?: AuthUser;
  error?: {
    code?: string;
    message?: string;
  };
}

const FEATURE_HIGHLIGHTS = [
  {
    icon: Radio,
    title: "Live SSE & BroadcastChannel Sync",
    description:
      "Public storefront enquiries stream into active advisor desks in under 5ms with monotonic cursor replay.",
  },
  {
    icon: FileCheck2,
    title: "Dubai Visa Desk & 48h Cutoff Shield",
    description:
      "Track 3-4 working day UAE SLAs, interactive 5-document folders, OTB clearances, and blacklist holds.",
  },
  {
    icon: Sparkles,
    title: "Gemini AI WhatsApp Studio",
    description:
      "Context-cached lead scoring and database-grounded WhatsApp reply drafts ready for one-tap launch.",
  },
] as const;

export function LoginClient({ nextPath, existingUser }: LoginClientProps) {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const { isDark } = useLandingTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submittingMode, setSubmittingMode] = useState<
    "credentials" | "demo" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const safeTarget =
    nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/dashboard";

  const submitLogin = async (
    payload: { demo: true } | { email: string; password: string },
    mode: "credentials" | "demo",
  ) => {
    setErrorMessage(null);
    setSubmittingMode(mode);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as LoginApiResponse;

      if (!res.ok) {
        setErrorMessage(
          body.error?.message ??
            "Sign-in failed. Verify your credentials or demo seed availability.",
        );
        return;
      }

      if (body.user) {
        broadcastLocalSync({
          entity: "USER",
          action: "UPDATED",
          entityId: body.user.id,
          title: `Signed in as ${body.user.name}`,
          detail: body.user.role,
        });
      }

      router.push(safeTarget);
      router.refresh();
    } catch {
      setErrorMessage(
        "Unable to reach authentication service. Please retry in a moment.",
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleCredentialSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage("Please enter both your team email and password.");
      return;
    }
    await submitLogin(
      { email: email.trim(), password },
      "credentials",
    );
  };

  return (
    <div
      className={`fy-root relative min-h-[100dvh] bg-[var(--fy-canvas)] px-4 py-8 text-[var(--fy-ink)] sm:px-6 lg:flex lg:items-center lg:justify-center lg:py-12 ${
        isDark ? "fy-dark" : ""
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 50% at 50% 0%, color-mix(in srgb, var(--fy-a) 15%, transparent), transparent 72%)",
        }}
      />

      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36 }}
        className="relative mx-auto w-full max-w-5xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="fy-ghost h-9 px-3.5 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Back to Public Storefront</span>
          </Link>
          <ThemeToggleButton />
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Editorial Hero Panel */}
            <div className="fy-hero fy-swirl flex flex-col justify-between p-7 text-white sm:p-9 lg:col-span-5">
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
                    <ChaloLogo size={24} variant="mark" className="text-white" />
                  </span>
                  <div>
                    <p className="text-base font-bold tracking-tight text-white">
                      ChaloGhoomne
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/75">
                      Concierge Operations CRM
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3 py-1 text-[11px] font-semibold text-white ring-1 ring-white/15">
                    <Lock className="h-3 w-3" strokeWidth={1.75} />
                    <span>HttpOnly JWT Protected Workspace</span>
                  </span>
                  <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                    Command Tours, Visas &amp; Follow-Ups in Real Time
                  </h1>
                  <p className="text-xs leading-relaxed text-white/80 sm:text-sm">
                    Built for New Delhi visa coordinators and travel advisors
                    managing high-velocity UAE, Schengen, and domestic itineraries.
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  {FEATURE_HIGHLIGHTS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="flex items-start gap-3 rounded-2xl border border-white/14 bg-white/10 p-3.5 backdrop-blur-sm"
                      >
                        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-emerald-200">
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-white/75">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 border-t border-white/15 pt-4 text-[11px] text-white/75">
                Shahpur Jat Desk · New Delhi · b2b@chaloghoomne.com
              </div>
            </div>

            {/* Right Sign-In Form Card */}
            <div className="flex flex-col justify-between bg-[var(--fy-card)] p-7 sm:p-9 lg:col-span-7">
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <StatusPill tone="success" dot>
                    Staff &amp; Admin Access
                  </StatusPill>
                  <RiseTitle
                    as="h2"
                    className="text-2xl font-extrabold tracking-tight text-[var(--fy-ink)] sm:text-3xl"
                  >
                    Sign In to Admin CRM
                  </RiseTitle>
                  <p className="text-xs text-[var(--fy-muted)] sm:text-sm">
                    Enter your team credentials or launch directly with the
                    seeded Super Admin demo account.
                  </p>
                </div>

                {existingUser && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--fy-success-bd)] bg-[var(--fy-success-bg)] px-4 py-3 text-xs">
                    <div className="text-[var(--fy-success-fg)]">
                      Signed in as <strong>{existingUser.name}</strong> (
                      {existingUser.role})
                    </div>
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-1 font-bold text-[var(--fy-success-fg)] hover:underline"
                    >
                      <span>Open Dashboard</span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Link>
                  </div>
                )}

                {/* Prominent One-Click Demo Sign-In */}
                <div className="rounded-2xl border border-[var(--fy-line-strong)] bg-[var(--fy-panel)] p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--fy-a)]">
                        Instant Evaluation Preview
                      </p>
                      <p className="mt-0.5 break-words text-xs text-[var(--fy-muted)]">
                        Signs into seeded Super Admin workspace (
                        <code className="font-mono text-[11px] text-[var(--fy-ink)]">
                          admin@chaloghoomne.com
                        </code>
                        )
                      </p>
                    </div>
                    <Magnetic
                      disabled={submittingMode !== null}
                      className="w-full shrink-0 sm:w-auto"
                    >
                      <button
                        type="button"
                        disabled={submittingMode !== null}
                        onClick={() => submitLogin({ demo: true }, "demo")}
                        className="fy-primary h-10 w-full shrink-0 whitespace-nowrap px-4 text-xs sm:w-auto sm:text-[13px]"
                      >
                        {submittingMode === "demo" ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              strokeWidth={1.75}
                            />
                            <span>Signing In...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                            <span>Demo Admin Sign-In</span>
                          </>
                        )}
                      </button>
                    </Magnetic>
                  </div>
                </div>

                <div className="relative flex items-center py-1">
                  <div className="w-full border-t border-[var(--fy-line)]" />
                  <span className="shrink-0 bg-[var(--fy-card)] px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--fy-soft)]">
                    Or Team Credentials
                  </span>
                  <div className="w-full border-t border-[var(--fy-line)]" />
                </div>

                <form
                  onSubmit={handleCredentialSubmit}
                  noValidate
                  className="space-y-4"
                >
                  <div>
                    <label
                      htmlFor="login-email"
                      className="mb-1.5 block text-xs font-semibold text-[var(--fy-ink-2)]"
                    >
                      Work Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="advisor@chaloghoomne.com"
                      className="w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3.5 py-2.5 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] transition-colors focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1.5 block text-xs font-semibold text-[var(--fy-ink-2)]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] py-2.5 pl-3.5 pr-10 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] transition-colors focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--fy-muted)] hover:text-[var(--fy-ink)] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={1.75} />
                        )}
                      </button>
                    </div>
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--fy-danger-fg)]"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submittingMode !== null}
                    className="fy-primary h-11 w-full text-sm"
                  >
                    {submittingMode === "credentials" ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          strokeWidth={1.75}
                        />
                        <span>Verifying Credentials...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In to Workspace</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                      </>
                    )}
                  </button>
                </form>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--fy-line)] pt-5 text-xs">
                <span className="text-[var(--fy-muted)]">
                  First-time setup or Admin Invite?
                </span>
                <Link
                  href="/setup"
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--fy-a)] hover:underline"
                >
                  <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Open Admin Setup &amp; Bootstrap</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
