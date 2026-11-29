"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ThemeToggleButton } from "@/components/landing/ThemeToggleButton";
import { useLandingTheme } from "@/components/landing/useLandingTheme";
import {
  Card,
  ChaloLogo,
  Magnetic,
  RiseTitle,
  StatusPill,
} from "@/components/ui/fernly-primitives";

interface SetupStatusPayload {
  needsInitialSetup: boolean;
  inviteCodeConfigured: boolean;
}

interface BootstrapApiResponse {
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[] | undefined>;
  };
}

const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3.5 py-2.5 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] transition-colors focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none";

export default function SetupPage() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const { isDark } = useLandingTheme();

  const [status, setStatus] = useState<SetupStatusPayload | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [setupLockedError, setSetupLockedError] = useState(false);

  const fetchSetupStatus = useCallback(async () => {
    const res = await fetch("/api/auth/setup-status", {
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Status check failed (${res.status})`);
    }
    const data = (await res.json()) as SetupStatusPayload;
    return {
      needsInitialSetup: Boolean(data.needsInitialSetup),
      inviteCodeConfigured: Boolean(data.inviteCodeConfigured),
    };
  }, []);

  const handleRefreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const next = await fetchSetupStatus();
      setStatus(next);
    } catch {
      setStatusError(
        "Could not verify database setup status. Check PostgreSQL connectivity and refresh.",
      );
    } finally {
      setLoadingStatus(false);
    }
  }, [fetchSetupStatus]);

  useEffect(() => {
    let active = true;
    fetchSetupStatus()
      .then((next) => {
        if (!active) return;
        setStatus(next);
        setStatusError(null);
      })
      .catch(() => {
        if (!active) return;
        setStatusError(
          "Could not verify database setup status. Check PostgreSQL connectivity and refresh.",
        );
      })
      .finally(() => {
        if (active) {
          setLoadingStatus(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchSetupStatus]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSetupLockedError(false);

    if (name.trim().length < 2) {
      setSubmitError("Full name must be at least 2 characters.");
      return;
    }
    if (!email.trim()) {
      setSubmitError("Please provide a valid work email address.");
      return;
    }
    if (password.length < 8) {
      setSubmitError("Password must be at least 8 characters long.");
      return;
    }

    const payload: Record<string, string> = {
      name: name.trim(),
      email: email.trim(),
      password,
    };

    if (status && !status.needsInitialSetup && inviteCode.trim()) {
      payload.inviteCode = inviteCode.trim();
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as BootstrapApiResponse;

      if (res.status === 201) {
        router.push("/dashboard");
        router.refresh();
        return;
      }

      if (res.status === 403 || body.error?.code === "SETUP_LOCKED") {
        setSetupLockedError(true);
        setSubmitError(
          body.error?.message ??
            "Initial setup is locked because an Admin account already exists.",
        );
        return;
      }

      setSubmitError(
        body.error?.message ??
          "Could not complete Admin setup. Please verify your inputs.",
      );
    } catch {
      setSubmitError(
        "Network error while contacting setup endpoint. Please retry.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const needsInitialSetup = status?.needsInitialSetup ?? true;
  const inviteCodeConfigured = status?.inviteCodeConfigured ?? false;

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
          <div className="flex items-center gap-2">
            <Link href="/login" className="fy-ghost h-9 px-3.5 text-xs font-semibold">
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Back to Admin Login</span>
            </Link>
            <Link href="/" className="fy-ghost hidden h-9 px-3.5 text-xs font-semibold sm:inline-flex">
              <span>Public Storefront</span>
            </Link>
          </div>
          <ThemeToggleButton />
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Side Security Model Callout Card */}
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
                      Admin Provisioning Security
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3 py-1 text-[11px] font-semibold text-white ring-1 ring-white/15">
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Bootstrap + Authenticated Team Invite</span>
                  </span>
                  <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                    Zero Open Sign-Ups After First Owner Setup
                  </h1>
                  <p className="text-xs leading-relaxed text-white/80 sm:text-sm">
                    Travel CRM databases hold sensitive passport scans, phone
                    numbers, and INR ledgers. ChaloGhoomne enforces an
                    industry-standard three-tier admin provisioning guard:
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rounded-2xl border border-white/14 bg-white/10 p-3.5 backdrop-blur-sm">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <CheckCircle2 className="h-4 w-4 text-emerald-300" strokeWidth={1.75} />
                      <span>1. First-Run Bootstrap (Empty DB)</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                      When zero users exist in PostgreSQL, the very first
                      account created here becomes the{" "}
                      <strong>SUPER_ADMIN</strong> owner and locks open
                      registration immediately.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/14 bg-white/10 p-3.5 backdrop-blur-sm">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <KeyRound className="h-4 w-4 text-amber-200" strokeWidth={1.75} />
                      <span>2. Server Invite Code Gate</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                      Once initialized, creating an extra <strong>ADMIN</strong>{" "}
                      from this page requires a non-empty{" "}
                      <code className="font-mono text-white">
                        ADMIN_INVITE_CODE
                      </code>{" "}
                      verified via SHA-256 timing-safe comparison.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/14 bg-white/10 p-3.5 backdrop-blur-sm">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Users className="h-4 w-4 text-sky-200" strokeWidth={1.75} />
                      <span>3. Authenticated Team Desk</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                      In day-to-day operations, an existing{" "}
                      <strong>SUPER_ADMIN</strong> provisions new advisors and
                      visa executives directly inside{" "}
                      <code className="font-mono text-white">/dashboard/team</code>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-white/15 pt-4 text-[11px] text-white/75">
                Passwords hashed with Node scrypt + random 16-byte salt
              </div>
            </div>

            {/* Right Setup Form Card */}
            <div className="flex flex-col justify-between bg-[var(--fy-card)] p-7 sm:p-9 lg:col-span-7">
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    {loadingStatus ? (
                      <StatusPill tone="neutral" dot>
                        Checking Setup State...
                      </StatusPill>
                    ) : needsInitialSetup ? (
                      <StatusPill tone="success" dot>
                        First-Run Bootstrap Open
                      </StatusPill>
                    ) : inviteCodeConfigured ? (
                      <StatusPill tone="info" dot>
                        Invite-Code Mode Active
                      </StatusPill>
                    ) : (
                      <StatusPill tone="warn" dot>
                        Open Setup Locked
                      </StatusPill>
                    )}

                    <RiseTitle
                      as="h2"
                      className="text-2xl font-extrabold tracking-tight text-[var(--fy-ink)] sm:text-3xl"
                    >
                      {needsInitialSetup
                        ? "Initialize Super Admin"
                        : "Admin Invite Provisioning"}
                    </RiseTitle>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleRefreshStatus()}
                    disabled={loadingStatus}
                    className="fy-ghost h-8 px-3 text-[11px] font-semibold"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        loadingStatus ? "animate-spin" : ""
                      }`}
                      strokeWidth={1.75}
                    />
                    <span>Refresh Status</span>
                  </button>
                </div>

                {statusError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--fy-danger-fg)]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                    />
                    <span>{statusError}</span>
                  </div>
                )}

                {!loadingStatus && !needsInitialSetup && !inviteCodeConfigured && (
                  <div className="rounded-2xl border border-[var(--fy-warn-bd)] bg-[var(--fy-warn-bg)] p-4 text-xs text-[var(--fy-warn-fg)]">
                    <div className="flex items-start gap-2.5">
                      <Lock
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      <div className="space-y-1.5">
                        <p className="font-bold">
                          Initial Bootstrap Already Completed (No Invite Code
                          Configured)
                        </p>
                        <p className="leading-relaxed">
                          An administrator already exists in PostgreSQL and{" "}
                          <code className="font-mono font-semibold">
                            ADMIN_INVITE_CODE
                          </code>{" "}
                          is currently empty on the server. Ask an existing{" "}
                          <strong>SUPER_ADMIN</strong> to sign in at{" "}
                          <Link href="/login" className="underline font-semibold">
                            /login
                          </Link>{" "}
                          and create your account inside{" "}
                          <strong>/dashboard/team</strong>.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {setupLockedError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] p-4 text-xs text-[var(--fy-danger-fg)]"
                  >
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      <div className="space-y-2">
                        <p className="font-bold">
                          Setup Locked (403 SETUP_LOCKED)
                        </p>
                        <p className="leading-relaxed">
                          Open bootstrap is disabled because an admin account is
                          already registered and the invite code was missing or
                          invalid. Ask your existing{" "}
                          <strong>SUPER_ADMIN</strong> to sign in and add your
                          account from <strong>Team &amp; Access</strong> at{" "}
                          <code className="font-mono font-semibold">
                            /dashboard/team
                          </code>
                          .
                        </p>
                        <Link
                          href="/login"
                          className="inline-flex items-center gap-1.5 font-bold underline"
                        >
                          <span>Go to Admin Login</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="setup-name"
                      className="mb-1.5 block text-xs font-semibold text-[var(--fy-ink-2)]"
                    >
                      Full Name *
                    </label>
                    <input
                      id="setup-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Aarif Saifi"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setup-email"
                      className="mb-1.5 block text-xs font-semibold text-[var(--fy-ink-2)]"
                    >
                      Work Email *
                    </label>
                    <input
                      id="setup-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@chaloghoomne.com"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setup-password"
                      className="mb-1.5 block text-xs font-semibold text-[var(--fy-ink-2)]"
                    >
                      Password (Minimum 8 Characters) *
                    </label>
                    <div className="relative">
                      <input
                        id="setup-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a strong passphrase"
                        className={`${INPUT_CLASS} pr-10`}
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

                  {!loadingStatus && !needsInitialSetup && (
                    <div>
                      <label
                        htmlFor="setup-invite-code"
                        className="mb-1.5 block text-xs font-semibold text-[var(--fy-ink-2)]"
                      >
                        Admin Invite Code *
                      </label>
                      <input
                        id="setup-invite-code"
                        type="password"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        placeholder="Enter ADMIN_INVITE_CODE from server configuration"
                        className={INPUT_CLASS}
                      />
                      <p className="mt-1 text-[11px] text-[var(--fy-muted)]">
                        Required because at least one admin user already exists.
                      </p>
                    </div>
                  )}

                  {submitError && !setupLockedError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--fy-danger-fg)]"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="pt-1">
                    <Magnetic disabled={submitting || loadingStatus}>
                      <button
                        type="submit"
                        disabled={submitting || loadingStatus}
                        className="fy-primary h-11 w-full px-6 text-sm"
                      >
                        {submitting ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              strokeWidth={1.75}
                            />
                            <span>Provisioning Admin Account...</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-4 w-4" strokeWidth={1.75} />
                            <span>
                              {needsInitialSetup
                                ? "Create Super Admin & Open CRM"
                                : "Verify Invite & Create Admin"}
                            </span>
                            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                          </>
                        )}
                      </button>
                    </Magnetic>
                  </div>
                </form>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--fy-line)] pt-5 text-xs">
                <span className="text-[var(--fy-muted)]">
                  Already have an Admin or Visa Executive account?
                </span>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--fy-a)] hover:underline"
                >
                  <span>Sign In at /login</span>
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
