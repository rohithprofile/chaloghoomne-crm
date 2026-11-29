"use client";

import {
  AlertCircle,
  Lock,
  Plus,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useCrmRealtime, useCrmShell } from "@/components/crm/CrmShell";
import {
  ApiClientError,
  USER_ROLE_META,
  apiFetch,
  formatDateTime,
  unwrapEntity,
  unwrapList,
  type TeamUserRecord,
} from "@/components/crm/crm-format";
import {
  Avatar,
  Card,
  CardTitle,
  Magnetic,
  ModalDialog,
  StatusPill,
  Switch,
  ViewHead,
} from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import type { UserRole } from "@/types/crm";

const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none";

export default function TeamPage() {
  const { user: currentUser, refreshUser } = useCrmShell();
  const { lastEvent } = useCrmRealtime();

  const [users, setUsers] = useState<TeamUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const canManageTeam =
    currentUser.role === "SUPER_ADMIN" || currentUser.role === "ADMIN";

  const loadUsers = useCallback(async () => {
    if (!canManageTeam) {
      setUsers([]);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<unknown>("/api/admin/users");
      setUsers(unwrapList<TeamUserRecord>(res, ["users"]));
      setErrorMsg(null);
    } catch {
      setErrorMsg("Unable to load team roster.");
    } finally {
      setLoading(false);
    }
  }, [canManageTeam]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  useEffect(() => {
    if (!lastEvent || !canManageTeam) return;
    if (lastEvent.entity === "USER") {
      const timer = window.setTimeout(() => {
        void loadUsers();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [lastEvent, canManageTeam, loadUsers]);

  const handlePatchUser = async (
    target: TeamUserRecord,
    patch: { role?: UserRole; isActive?: boolean },
  ) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<unknown>("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify({ id: target.id, ...patch }),
      });
      const updated = unwrapEntity<TeamUserRecord>(res, ["user"]);
      setUsers((prev) =>
        prev.map((u) => (u.id === updated.id ? updated : u)),
      );
      broadcastLocalSync({
        entity: "USER",
        action: "UPDATED",
        entityId: updated.id,
        title: `Updated access for ${updated.name}`,
        detail: `${updated.role} · ${updated.isActive ? "Active" : "Inactive"}`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        void refreshUser();
      }
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update team member.",
      );
      void loadUsers();
    }
  };

  if (!canManageTeam) {
    return (
      <div className="space-y-5">
        <ViewHead
          eyebrow="Role-Based Access Control"
          title="Team & Access"
          subtitle="Restricted to Super Admin and Admin workspaces."
        />
        <Card className="mx-auto max-w-2xl space-y-4 p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--fy-warn-bg)] text-[var(--fy-warn-fg)]">
              <Lock className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-[var(--fy-ink)]">
                  Admin Access Required
                </h2>
                <StatusPill tone="neutral" dot>
                  {USER_ROLE_META[currentUser.role].label}
                </StatusPill>
              </div>
              <p className="text-xs leading-relaxed text-[var(--fy-muted)]">
                Your active account (<strong>{currentUser.name}</strong>) is currently assigned the{" "}
                <strong>{USER_ROLE_META[currentUser.role].label}</strong> role. Only{" "}
                <strong>Super Admin</strong> or <strong>Admin</strong> accounts can view or modify
                staff roles and team access.
              </p>
              <p className="text-xs leading-relaxed text-[var(--fy-soft)]">
                If an Admin promotes your role, permissions unlock here automatically in real time.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--fy-line)] pt-4">
            <Link href="/dashboard" className="fy-primary px-4 py-2 text-xs">
              Back to Command Dashboard
            </Link>
            <button
              type="button"
              onClick={() => void refreshUser()}
              className="fy-ghost px-4 py-2 text-xs"
            >
              Sync Permissions Now
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ViewHead
        eyebrow="Role-Based Access Control"
        title="Team & Access"
        subtitle="Manage Super Admins, Admins, and Visa Executives with scrypt authentication and active-session verification."
        actions={
          canManageTeam && (
            <Magnetic>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="fy-primary px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Create Admin / Visa Executive</span>
              </button>
            </Magnetic>
          )
        }
      />

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs text-[var(--fy-danger-fg)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Team Members List */}
        <div className="space-y-3 xl:col-span-8">
          {loading ? (
            <Card className="py-12 text-center text-sm text-[var(--fy-muted)]">
              Loading team roster...
            </Card>
          ) : (
            users.map((member) => {
              const isSelf = member.id === currentUser.id;
              const isSuperAdmin = member.role === "SUPER_ADMIN";
              const canEditMember =
                canManageTeam &&
                (!isSuperAdmin || currentUser.role === "SUPER_ADMIN");

              return (
                <Card
                  key={member.id}
                  className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Avatar
                      name={member.name}
                      size="lg"
                      status={member.isActive ? "online" : "offline"}
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-[var(--fy-ink)]">
                          {member.name}
                        </span>
                        {isSelf && <StatusPill tone="info">You</StatusPill>}
                        <StatusPill tone={USER_ROLE_META[member.role].tone} dot>
                          {USER_ROLE_META[member.role].label}
                        </StatusPill>
                        {!member.isActive && (
                          <StatusPill tone="danger">Suspended</StatusPill>
                        )}
                      </div>
                      <div className="truncate text-xs text-[var(--fy-muted)]">
                        {member.email}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--fy-soft)] fy-nums">
                        <span>{member._count?.leads ?? 0} leads</span>
                        <span>·</span>
                        <span>{member._count?.visas ?? 0} visas</span>
                        <span>·</span>
                        <span>
                          Last login:{" "}
                          {formatDateTime(member.lastLoginAt, "Never")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3 self-end sm:self-center">
                    <select
                      aria-label={`Role for ${member.name}`}
                      disabled={!canEditMember}
                      value={member.role}
                      onChange={(e) =>
                        void handlePatchUser(member, {
                          role: e.target.value as UserRole,
                        })
                      }
                      className="rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-1.5 text-xs font-semibold text-[var(--fy-ink)] disabled:opacity-55"
                    >
                      {currentUser.role === "SUPER_ADMIN" && (
                        <option value="SUPER_ADMIN">Super Admin</option>
                      )}
                      <option value="ADMIN">Admin</option>
                      <option value="AGENT">Visa Executive</option>
                    </select>

                    <Switch
                      size="sm"
                      disabled={!canEditMember || isSelf}
                      checked={member.isActive}
                      onCheckedChange={(checked) =>
                        void handlePatchUser(member, { isActive: checked })
                      }
                      label={member.isActive ? "Active" : "Disabled"}
                    />
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* Admin Creation Security Policy Guide */}
        <div className="space-y-4 xl:col-span-4">
          <Card variant="hero" className="space-y-3">
            <div className="relative z-10 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/80">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
              <span>Security Policy</span>
            </div>
            <h3 className="relative z-10 text-lg font-bold text-white">
              Zero Public Sign-Up Architecture
            </h3>
            <p className="relative z-10 text-xs leading-relaxed text-white/80">
              ChaloGhoomne blocks open `/register` routes. New staff accounts
              are provisioned exclusively here or via locked first-run
              bootstrap.
            </p>
          </Card>

          <Card className="space-y-3 text-xs">
            <CardTitle
              title="Admin Creation Policy Guide"
              icon={<Lock className="h-4 w-4" strokeWidth={1.75} />}
            />
            <ul className="space-y-2.5 text-[var(--fy-ink-2)]">
              <li className="flex items-start gap-2">
                <UserCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fy-a)]"
                  strokeWidth={1.75}
                />
                <span>
                  <strong className="text-[var(--fy-ink)]">
                    First-Run Bootstrap Lock:
                  </strong>{" "}
                  `/setup` creates the initial `SUPER_ADMIN` only when `User`
                  table count is `0`, then locks with `403 SETUP_LOCKED`.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <UserPlus
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fy-a)]"
                  strokeWidth={1.75}
                />
                <span>
                  <strong className="text-[var(--fy-ink)]">
                    Authenticated Team Creation:
                  </strong>{" "}
                  Only active `SUPER_ADMIN` or `ADMIN` sessions can call `POST
                  /api/admin/users`.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fy-a)]"
                  strokeWidth={1.75}
                />
                <span>
                  <strong className="text-[var(--fy-ink)]">
                    Invite Code &amp; Scrypt:
                  </strong>{" "}
                  Optional `ADMIN_INVITE_CODE` verified with `timingSafeEqual`;
                  all passwords stored with 16-byte salted `scrypt`.
                </span>
              </li>
            </ul>
          </Card>
        </div>
      </div>

      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Admin / Visa Executive"
        subtitle="Provision a new team account with scrypt password hashing"
      >
        <CreateUserFormBody
          onClose={() => setCreateOpen(false)}
          onSaved={() => void loadUsers()}
        />
      </ModalDialog>
    </div>
  );
}

function CreateUserFormBody({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "AGENT">("AGENT");
  const [inviteCode, setInviteCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<unknown>("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          inviteCode: inviteCode.trim() || undefined,
        }),
      });
      const created = unwrapEntity<TeamUserRecord>(res, ["user"]);
      broadcastLocalSync({
        entity: "USER",
        action: "CREATED",
        entityId: created.id,
        title: `Added ${created.name} (${created.role})`,
        detail: created.email,
      });
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to create team member.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-3 py-2 text-xs text-[var(--fy-danger-fg)]">
          {errorMsg}
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Full Name *
        </label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Meera Kapoor"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Work Email *
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="meera@chaloghoomne.com"
          className={INPUT_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Temporary Password (min 8 chars) *
          </label>
          <input
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Role
          </label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "ADMIN" | "AGENT")}
            className={INPUT_CLASS}
          >
            <option value="AGENT">Visa Executive (AGENT)</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Admin Invite Code (only if configured in .env)
        </label>
        <input
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value)}
          placeholder="Optional unless ADMIN_INVITE_CODE is set"
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex justify-end gap-2 border-t border-[var(--fy-line)] pt-3">
        <button type="button" onClick={onClose} className="fy-ghost px-4 py-2 text-xs">
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="fy-primary px-5 py-2 text-xs">
          {submitting && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
          )}
          <span>Provision Account</span>
        </button>
      </div>
    </form>
  );
}
