"use client";

import {
  Activity,
  Database,
  LogOut,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  useCrmRealtime,
  useCrmShell,
  useCrmTheme,
} from "@/components/crm/CrmShell";
import {
  USER_ROLE_META,
  apiFetch,
  formatDateTime,
  type AccentKey,
  type HealthPayload,
} from "@/components/crm/crm-format";
import {
  Avatar,
  Card,
  CardTitle,
  Radios,
  Seg,
  StatusPill,
  Switch,
  ViewHead,
} from "@/components/ui/fernly-primitives";

type SettingsTab = "profile" | "appearance" | "realtime";

export default function SettingsPage() {
  const router = useRouter();
  const { user } = useCrmShell();
  const { dark, setDark, accent, setAccent, accents } = useCrmTheme();
  const { status: syncStatus, reconnect } = useCrmRealtime();

  const [tab, setTab] = useState<SettingsTab>("profile");
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  const checkHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const payload = await apiFetch<HealthPayload>("/api/health");
      setHealth(payload);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkHealth();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkHealth]);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <ViewHead
        eyebrow="Workspace Preferences & Diagnostics"
        title="Settings"
        subtitle="Customize your Fernly Light/Dark surface mode, 4-accent palette, and inspect PostgreSQL, SSE, and Gemini AI status."
      />

      <Seg
        value={tab}
        onChange={setTab}
        layoutId="settings-tab-seg"
        options={[
          {
            value: "profile",
            label: "Profile",
            icon: <User className="h-3.5 w-3.5" strokeWidth={1.75} />,
          },
          {
            value: "appearance",
            label: "Appearance",
            icon: <Palette className="h-3.5 w-3.5" strokeWidth={1.75} />,
          },
          {
            value: "realtime",
            label: "Realtime & Compliance",
            icon: <Activity className="h-3.5 w-3.5" strokeWidth={1.75} />,
          },
        ]}
      />

      {tab === "profile" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-7">
            <CardTitle
              title="Authenticated Concierge Profile"
              subtitle="Verified via HttpOnly JWT + live PostgreSQL active user check"
            />

            <div className="flex items-center gap-4 rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-4">
              <Avatar name={user.name} size="lg" status="online" />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-[var(--fy-ink)]">
                    {user.name}
                  </span>
                  <StatusPill tone={USER_ROLE_META[user.role].tone} dot>
                    {USER_ROLE_META[user.role].label}
                  </StatusPill>
                </div>
                <div className="text-xs text-[var(--fy-muted)]">{user.email}</div>
                <div className="font-mono text-[11px] text-[var(--fy-soft)]">
                  ID: {user.id}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-[var(--fy-line)] pt-3">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-2 text-xs font-semibold text-[var(--fy-danger-fg)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Sign Out of CRM</span>
              </button>
            </div>
          </Card>

          <Card variant="hero" className="space-y-3 lg:col-span-5">
            <div className="relative z-10 text-xs font-semibold uppercase tracking-wider text-white/75">
              ChaloGhoomne Concierge Desk
            </div>
            <h3 className="relative z-10 text-lg font-bold text-white">
              Shahpur Jat, New Delhi
            </h3>
            <p className="relative z-10 text-xs leading-relaxed text-white/80">
              B2B &amp; Direct Visa Operations · b2b@chaloghoomne.com · +91
              95555 35252
            </p>
          </Card>
        </div>
      )}

      {tab === "appearance" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="space-y-5 lg:col-span-7">
            <CardTitle
              title="Surface Mode & 4-Accent Engine"
              subtitle="Persisted automatically in localStorage across your workspace"
            />

            <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-4">
              <Switch
                checked={dark}
                onCheckedChange={setDark}
                label={dark ? "Dark Atelier Mode" : "Warm Light Atelier Mode"}
                description="Toggles crisp dark botanical surfaces while keeping tabular metrics legible."
              />
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[var(--fy-ink)]">
                Primary Brand Accent
              </div>
              <Radios<AccentKey>
                value={accent}
                onChange={setAccent}
                orientation="horizontal"
                options={(Object.keys(accents) as AccentKey[]).map((key) => ({
                  value: key,
                  label: accents[key].label,
                  description: accents[key].description,
                  badge: (
                    <span
                      className="h-4 w-4 rounded-full ring-1 ring-black/10"
                      style={{ backgroundColor: accents[key].hex }}
                    />
                  ),
                }))}
              />
            </div>
          </Card>

          <Card variant="hero" className="flex flex-col justify-between gap-4 lg:col-span-5">
            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                Live Preview
              </span>
              <h3 className="mt-3 text-xl font-bold text-white">
                {accents[accent].label}
              </h3>
              <p className="mt-1 text-xs text-white/80">
                Active CSS variable `--fy-a: {accents[accent].hex}` updates
                sidebar rails, buttons, gauges, and interactive visa folders in
                real time.
              </p>
            </div>
            <div className="relative z-10 font-mono text-xs text-white/85">
              Mode: {dark ? "Dark (.fy-dark)" : "Light (.fy-root)"}
            </div>
          </Card>
        </div>
      )}

      {tab === "realtime" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-7">
            <CardTitle
              title="System Health & Real-Time Stream"
              subtitle="Live probe against /api/health and SSE EventSource"
              action={
                <button
                  type="button"
                  disabled={healthLoading}
                  onClick={() => void checkHealth()}
                  className="fy-ghost px-3 py-1.5 text-xs"
                >
                  <RefreshCw
                    className={healthLoading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                    strokeWidth={1.75}
                  />
                  <span>Re-check</span>
                </button>
              }
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fy-ink)]">
                    <Database className="h-4 w-4 text-[var(--fy-a)]" strokeWidth={1.75} />
                    PostgreSQL 18
                  </span>
                  <StatusPill
                    tone={health?.database.connected ? "success" : "danger"}
                    dot
                  >
                    {health?.database.connected ? "Connected" : "Checking"}
                  </StatusPill>
                </div>
                <div className="mt-2 text-xs text-[var(--fy-muted)] fy-nums">
                  Query latency:{" "}
                  {health ? `${health.database.latencyMs}ms` : "--"}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fy-ink)]">
                    <Sparkles className="h-4 w-4 text-[var(--fy-a)]" strokeWidth={1.75} />
                    Gemini AI Studio
                  </span>
                  <StatusPill
                    tone={health?.ai.configured ? "success" : "warn"}
                    dot
                  >
                    {health?.ai.configured ? "Configured" : "Key Unset (503 Safe)"}
                  </StatusPill>
                </div>
                <div className="mt-2 text-xs text-[var(--fy-muted)]">
                  Model: {health?.ai.model ?? "gemini-2.5-flash"}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fy-ink)]">
                    <Activity className="h-4 w-4 text-[var(--fy-a)]" strokeWidth={1.75} />
                    SSE + BroadcastChannel
                  </span>
                  <StatusPill
                    tone={syncStatus === "live" ? "success" : "warn"}
                    dot
                  >
                    {syncStatus}
                  </StatusPill>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-[var(--fy-muted)]">
                  <span>Stream: /api/events/stream</span>
                  <button
                    type="button"
                    onClick={reconnect}
                    className="font-semibold text-[var(--fy-a)] hover:underline cursor-pointer"
                  >
                    Reconnect
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fy-ink)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--fy-a)]" strokeWidth={1.75} />
                    Auth &amp; Invite Guard
                  </span>
                  <StatusPill
                    tone={health?.auth.jwtConfigured ? "success" : "danger"}
                    dot
                  >
                    {health?.auth.jwtConfigured ? "JWT Ready" : "Missing"}
                  </StatusPill>
                </div>
                <div className="mt-2 text-xs text-[var(--fy-muted)]">
                  Invite Code:{" "}
                  {health?.auth.inviteCodeConfigured ? "Enforced" : "Optional"} ·{" "}
                  {health ? formatDateTime(health.timestamp) : ""}
                </div>
              </div>
            </div>
          </Card>

          <Card className="space-y-3 lg:col-span-5">
            <CardTitle
              title="ChaloGhoomne Visa Compliance Rules"
              subtitle="Grounded automatically into every AI summary & WhatsApp draft"
            />
            <ul className="space-y-2 text-xs text-[var(--fy-ink-2)]">
              <li className="rounded-xl bg-[var(--fy-panel)] p-3">
                <strong className="text-[var(--fy-ink)]">
                  Dubai 3–4 Working Days SLA:
                </strong>{" "}
                Standard tourist E-Visa turnaround window (subject to GDRFA
                clearance).
              </li>
              <li className="rounded-xl bg-[var(--fy-panel)] p-3">
                <strong className="text-[var(--fy-ink)]">
                  Advance Fee Policy:
                </strong>{" "}
                Visa fees must be paid in advance prior to filing and remain
                non-refundable upon embassy submission.
              </li>
              <li className="rounded-xl bg-[var(--fy-panel)] p-3">
                <strong className="text-[var(--fy-ink)]">
                  48-Hour Correction Cutoff:
                </strong>{" "}
                Passport or name corrections must be informed at least 48 hours
                prior to departure.
              </li>
              <li className="rounded-xl bg-[var(--fy-panel)] p-3">
                <strong className="text-[var(--fy-ink)]">
                  OTB &amp; Blacklist Holds:
                </strong>{" "}
                Ok To Board is excluded unless explicitly cleared; random
                immigration name-match holds are tracked under `BLACKLIST_HOLD`.
              </li>
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
