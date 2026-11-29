"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Bell,
  CalendarClock,
  CheckCheck,
  Compass,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlaneTakeoff,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { Avatar, ChaloLogo, StatusPill } from "@/components/ui/fernly-primitives";
import {
  broadcastLocalSync,
  useRealtimeSync,
  type RealtimeSyncStatus,
} from "@/hooks/useRealtimeSync";
import { cn } from "@/lib/utils";
import type { AuthUser, CrmEntityType, CrmEventItem } from "@/types/crm";
import {
  FERNLY_ACCENTS,
  USER_ROLE_META,
  apiFetch,
  formatRelativeTime,
  getEntityRoute,
  type AccentKey,
  type DashboardStatsExtended,
} from "./crm-format";

const THEME_STORAGE_KEY = "cg-crm-theme";
const ACCENT_STORAGE_KEY = "cg-crm-accent";
const THEME_CHANGE_EVENT = "cg-crm-theme-change";

function subscribeThemeStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(THEME_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(THEME_CHANGE_EVENT, handler);
  };
}

function getThemeSnapshot(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark"
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function getAccentSnapshot(): AccentKey {
  if (typeof window === "undefined") return "emerald";
  try {
    const raw = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    if (
      raw === "emerald" ||
      raw === "ocean" ||
      raw === "teal" ||
      raw === "ember"
    ) {
      return raw;
    }
    return "emerald";
  } catch {
    return "emerald";
  }
}

function writeThemeStorage(mode: "light" | "dark"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

function writeAccentStorage(accent: AccentKey): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

export interface CrmThemeContextValue {
  dark: boolean;
  setDark: (next: boolean) => void;
  toggleDark: () => void;
  accent: AccentKey;
  setAccent: (next: AccentKey) => void;
  accents: typeof FERNLY_ACCENTS;
}

export interface CrmBadgeCounts {
  openLeads: number;
  pendingFollowUps: number;
  overdueFollowUps: number;
  activeVisas: number;
  visaAlerts: number;
  bookings: number;
}

export interface CrmRealtimeContextValue {
  status: RealtimeSyncStatus;
  lastEvent: CrmEventItem | null;
  recentEvents: CrmEventItem[];
  unreadCount: number;
  readEventIds: Set<number>;
  markEventRead: (id: number) => void;
  markAllRead: () => void;
  reconnect: () => void;
  badgeCounts: CrmBadgeCounts;
  refreshBadges: () => Promise<void>;
}

export interface CrmShellContextValue {
  user: AuthUser;
  refreshUser: () => Promise<void>;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const CrmThemeContext = createContext<CrmThemeContextValue | null>(null);
const CrmRealtimeContext = createContext<CrmRealtimeContextValue | null>(null);
const CrmShellContext = createContext<CrmShellContextValue | null>(null);

export function useCrmTheme(): CrmThemeContextValue {
  const ctx = useContext(CrmThemeContext);
  if (!ctx) {
    throw new Error("useCrmTheme must be used within CrmShell.");
  }
  return ctx;
}

export function useCrmRealtime(): CrmRealtimeContextValue {
  const ctx = useContext(CrmRealtimeContext);
  if (!ctx) {
    throw new Error("useCrmRealtime must be used within CrmShell.");
  }
  return ctx;
}

export function useCrmShell(): CrmShellContextValue {
  const ctx = useContext(CrmShellContext);
  if (!ctx) {
    throw new Error("useCrmShell must be used within CrmShell.");
  }
  return ctx;
}

function EntityGlyph({ entity }: { entity: CrmEntityType }) {
  switch (entity) {
    case "LEAD":
      return <Users className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "FOLLOWUP":
      return <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "VISA":
      return <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "BOOKING":
      return <PlaneTakeoff className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "PACKAGE":
      return <Compass className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "USER":
      return <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />;
    case "AI":
      return <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />;
    default:
      return <Bell className="h-3.5 w-3.5" strokeWidth={1.75} />;
  }
}

export interface CrmShellProps {
  initialUser: AuthUser;
  children: ReactNode;
}

export function CrmShell({ initialUser, children }: CrmShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReduced = useReducedMotion();

  const themeMode = useSyncExternalStore<"light" | "dark">(
    subscribeThemeStore,
    getThemeSnapshot,
    () => "light" as const,
  );
  const accent = useSyncExternalStore<AccentKey>(
    subscribeThemeStore,
    getAccentSnapshot,
    () => "emerald" as const,
  );
  const dark = themeMode === "dark";

  const setDark = useCallback((next: boolean) => {
    writeThemeStorage(next ? "dark" : "light");
  }, []);

  const toggleDark = useCallback(() => {
    writeThemeStorage(themeMode === "dark" ? "light" : "dark");
  }, [themeMode]);

  const setAccent = useCallback((next: AccentKey) => {
    writeAccentStorage(next);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.setAttribute("data-accent", accent);
  }, [dark, accent]);

  const [currentUser, setCurrentUser] = useState<AuthUser>(initialUser);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        router.refresh();
        return;
      }
      if (!res.ok) return;
      const body = (await res.json().catch(() => ({}))) as { user?: AuthUser };
      if (body.user) {
        const nextUser = body.user;
        setCurrentUser((prev) => {
          if (
            prev.id !== nextUser.id ||
            prev.role !== nextUser.role ||
            prev.name !== nextUser.name ||
            prev.email !== nextUser.email
          ) {
            router.refresh();
            return nextUser;
          }
          return prev;
        });
      }
    } catch {
      // Ignore transient offline/network errors
    }
  }, [router]);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const [badgeCounts, setBadgeCounts] = useState<CrmBadgeCounts>({
    openLeads: 0,
    pendingFollowUps: 0,
    overdueFollowUps: 0,
    activeVisas: 0,
    visaAlerts: 0,
    bookings: 0,
  });
  const [seededEvents, setSeededEvents] = useState<CrmEventItem[]>([]);
  const [initialSince, setInitialSince] = useState<number>(0);

  const [readEventIds, setReadEventIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [seededReadBaselineDone, setSeededReadBaselineDone] =
    useState<boolean>(false);
  const [toastEvent, setToastEvent] = useState<CrmEventItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [trayOpen, setTrayOpen] = useState<boolean>(false);
  const trayRef = useRef<HTMLDivElement>(null);
  const [moreOpen, setMoreOpen] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);

  const refreshBadges = useCallback(async () => {
    try {
      const stats = await apiFetch<DashboardStatsExtended>(
        "/api/dashboard/stats",
      );
      setBadgeCounts({
        openLeads: stats.leads.active,
        pendingFollowUps: stats.followUps.pendingTotal,
        overdueFollowUps: stats.followUps.overdue,
        activeVisas: stats.visas.inProgress + stats.visas.pendingDocs,
        visaAlerts:
          stats.visas.correction48hAlerts +
          stats.visas.blacklistHolds +
          stats.visas.otbPending,
        bookings: stats.revenue.confirmedOrActiveBookings,
      });
      if (Array.isArray(stats.recentEvents)) {
        setSeededEvents(stats.recentEvents);
        if (!seededReadBaselineDone) {
          setReadEventIds(new Set(stats.recentEvents.map((e) => e.id)));
          setSeededReadBaselineDone(true);
        }
      }
      if (typeof stats.latestEventId === "number") {
        setInitialSince((prev) => Math.max(prev, stats.latestEventId));
      }
    } catch {
      // Ignore silent background badge refresh failures
    }
  }, [seededReadBaselineDone]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshBadges();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshBadges]);

  const handleIncomingSync = useCallback(
    (evt: CrmEventItem) => {
      setToastEvent(evt);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToastEvent(null);
      }, 6500);
      void refreshBadges();
      if (evt.entity === "USER") {
        void refreshUser();
      }
    },
    [refreshBadges, refreshUser],
  );

  useEffect(() => {
    const onFocus = () => {
      void refreshUser();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshUser]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const { status, lastEvent, recentEvents, reconnect } = useRealtimeSync({
    enabled: true,
    initialSince,
    initialEvents: seededEvents,
    maxRecent: 25,
    onSync: handleIncomingSync,
  });

  useEffect(() => {
    if (!trayOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (trayRef.current && !trayRef.current.contains(event.target as Node)) {
        setTrayOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [trayOpen]);

  const markEventRead = useCallback((id: number) => {
    setReadEventIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const markAllRead = useCallback(() => {
    setReadEventIds((prev) => {
      const next = new Set(prev);
      for (const evt of recentEvents) {
        next.add(evt.id);
      }
      return next;
    });
  }, [recentEvents]);

  const unreadCount = useMemo(
    () => recentEvents.filter((evt) => !readEventIds.has(evt.id)).length,
    [recentEvents, readEventIds],
  );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      broadcastLocalSync({
        entity: "USER",
        action: "UPDATED",
        entityId: currentUser.id,
        title: `${currentUser.name} signed out`,
      });
    } catch {
      // Ignore error and navigate to login
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pathname !== "/dashboard/leads") {
      router.push("/dashboard/leads");
    }
  };

  const themeValue = useMemo<CrmThemeContextValue>(
    () => ({
      dark,
      setDark,
      toggleDark,
      accent,
      setAccent,
      accents: FERNLY_ACCENTS,
    }),
    [dark, setDark, toggleDark, accent, setAccent],
  );

  const realtimeValue = useMemo<CrmRealtimeContextValue>(
    () => ({
      status,
      lastEvent,
      recentEvents,
      unreadCount,
      readEventIds,
      markEventRead,
      markAllRead,
      reconnect,
      badgeCounts,
      refreshBadges,
    }),
    [
      status,
      lastEvent,
      recentEvents,
      unreadCount,
      readEventIds,
      markEventRead,
      markAllRead,
      reconnect,
      badgeCounts,
      refreshBadges,
    ],
  );

  const shellValue = useMemo<CrmShellContextValue>(
    () => ({
      user: currentUser,
      refreshUser,
      searchQuery,
      setSearchQuery,
    }),
    [currentUser, refreshUser, searchQuery],
  );

  const canManageTeam =
    currentUser.role === "SUPER_ADMIN" || currentUser.role === "ADMIN";

  const menuNavItems = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: undefined,
      warn: false,
    },
    {
      href: "/dashboard/leads",
      label: "Leads",
      icon: Users,
      badge: badgeCounts.openLeads,
      warn: false,
    },
    {
      href: "/dashboard/followups",
      label: "Follow-ups",
      icon: CalendarClock,
      badge: badgeCounts.pendingFollowUps,
      warn: badgeCounts.overdueFollowUps > 0,
    },
    {
      href: "/dashboard/visas",
      label: "Visas",
      icon: FileCheck2,
      badge: badgeCounts.visaAlerts || badgeCounts.activeVisas,
      warn: badgeCounts.visaAlerts > 0,
    },
    {
      href: "/dashboard/bookings",
      label: "Bookings",
      icon: PlaneTakeoff,
      badge: badgeCounts.bookings,
      warn: false,
    },
    {
      href: "/dashboard/packages",
      label: "Packages",
      icon: Compass,
      badge: undefined,
      warn: false,
    },
  ];

  const adminNavItems = [
    ...(canManageTeam
      ? [
          {
            href: "/dashboard/team",
            label: "Team & Access",
            icon: ShieldCheck,
          },
        ]
      : []),
    {
      href: "/dashboard/settings",
      label: "Settings",
      icon: SlidersHorizontal,
    },
  ];

  const mobileTabItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/dashboard/leads", label: "Leads", icon: Users },
    { href: "/dashboard/followups", label: "Follow-ups", icon: CalendarClock },
    { href: "/dashboard/visas", label: "Visas", icon: FileCheck2 },
  ];

  const isActiveRoute = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const rootStyle = {
    "--fy-a": FERNLY_ACCENTS[accent].hex,
  } as CSSProperties;

  return (
    <CrmThemeContext.Provider value={themeValue}>
      <CrmRealtimeContext.Provider value={realtimeValue}>
        <CrmShellContext.Provider value={shellValue}>
          <div
            style={rootStyle}
            data-accent={accent}
            className={cn(
              "fy-root flex min-h-[100dvh] bg-[var(--fy-canvas)] text-[var(--fy-ink)] transition-colors duration-200",
              dark && "fy-dark dark",
            )}
          >
            {/* Desktop Left Sidebar */}
            <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:w-[264px] lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[var(--fy-line)] lg:bg-[var(--fy-card)] lg:px-4 lg:py-5">
              <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto fy-noscroll">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-3 rounded-2xl px-2 py-1 transition-opacity hover:opacity-90"
                >
                  <ChaloLogo variant="badge" size={34} />
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-bold tracking-tight text-[var(--fy-ink)]">
                      ChaloGhoomne
                    </div>
                    <div className="truncate text-[11px] font-medium text-[var(--fy-muted)]">
                      Visa &amp; Travel Concierge
                    </div>
                  </div>
                </Link>

                <nav aria-label="Primary CRM Navigation" className="space-y-5">
                  <div>
                    <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-soft)]">
                      Menu
                    </div>
                    <ul className="space-y-1">
                      {menuNavItems.map((item) => {
                        const active = isActiveRoute(item.href);
                        const Icon = item.icon;
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              className={cn(
                                "group relative flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                                active
                                  ? "bg-[var(--fy-100)] font-semibold text-[var(--fy-900)] dark:text-[#e6f7ee]"
                                  : "text-[var(--fy-muted)] hover:bg-[var(--fy-panel)] hover:text-[var(--fy-ink)]",
                              )}
                            >
                              {active && (
                                <motion.span
                                  layoutId="crm-nav-rail"
                                  transition={{
                                    type: "spring",
                                    stiffness: 420,
                                    damping: 32,
                                  }}
                                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--fy-a)]"
                                />
                              )}
                              <span className="flex min-w-0 items-center gap-2.5">
                                <Icon
                                  className={cn(
                                    "h-4 w-4 shrink-0 transition-colors",
                                    active
                                      ? "text-[var(--fy-a)]"
                                      : "text-[var(--fy-soft)] group-hover:text-[var(--fy-ink)]",
                                  )}
                                  strokeWidth={1.75}
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {typeof item.badge === "number" &&
                                item.badge > 0 && (
                                  <span
                                    className={cn(
                                      "rounded-full px-2 py-0.5 text-[10px] font-bold fy-nums",
                                      item.warn
                                        ? "bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)]"
                                        : active
                                          ? "bg-[var(--fy-card)] text-[var(--fy-ink)]"
                                          : "bg-[var(--fy-panel)] text-[var(--fy-muted)]",
                                    )}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div>
                    <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-soft)]">
                      {canManageTeam ? "Admin" : "General"}
                    </div>
                    <ul className="space-y-1">
                      {adminNavItems.map((item) => {
                        const active = isActiveRoute(item.href);
                        const Icon = item.icon;
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              className={cn(
                                "group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                                active
                                  ? "bg-[var(--fy-100)] font-semibold text-[var(--fy-900)] dark:text-[#e6f7ee]"
                                  : "text-[var(--fy-muted)] hover:bg-[var(--fy-panel)] hover:text-[var(--fy-ink)]",
                              )}
                            >
                              {active && (
                                <motion.span
                                  layoutId="crm-nav-rail"
                                  transition={{
                                    type: "spring",
                                    stiffness: 420,
                                    damping: 32,
                                  }}
                                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--fy-a)]"
                                />
                              )}
                              <Icon
                                className={cn(
                                  "h-4 w-4 shrink-0 transition-colors",
                                  active
                                    ? "text-[var(--fy-a)]"
                                    : "text-[var(--fy-soft)] group-hover:text-[var(--fy-ink)]",
                                )}
                                strokeWidth={1.75}
                              />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </nav>
              </div>

              {/* Bottom Swirl Visa SLA Focus Card */}
              <div className="mt-4 pt-2">
                <Link
                  href="/dashboard/visas"
                  className="fy-hero fy-swirl group block rounded-[20px] p-4 transition-transform hover:-translate-y-0.5"
                >
                  <div className="relative z-10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                        <ShieldAlert className="h-3 w-3" strokeWidth={1.75} />
                        Dubai 3–4d SLA
                      </span>
                      <ArrowUpRight
                        className="h-4 w-4 text-white/80 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        strokeWidth={1.75}
                      />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">
                        {badgeCounts.visaAlerts > 0
                          ? `${badgeCounts.visaAlerts} Visa Compliance Alert${badgeCounts.visaAlerts === 1 ? "" : "s"}`
                          : "Visa Desk Active"}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-white/75">
                        48h correction cutoff, OTB clearance &amp; blacklist hold
                        watch.
                      </p>
                    </div>
                  </div>
                </Link>
              </div>
            </aside>

            {/* Main Workspace Area */}
            <div className="flex min-w-0 flex-1 flex-col">
              {/* Top Command Bar */}
              <header className="sticky top-0 z-30 border-b border-[var(--fy-line)] bg-[var(--fy-glass)] backdrop-blur-md">
                <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
                  {/* Mobile Brand + Search */}
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Link
                      href="/dashboard"
                      className="flex shrink-0 items-center gap-2 lg:hidden"
                    >
                      <ChaloLogo variant="badge" size={30} />
                      <span className="hidden text-sm font-bold tracking-tight text-[var(--fy-ink)] sm:inline">
                        ChaloGhoomne
                      </span>
                    </Link>

                    <form
                      onSubmit={handleSearchSubmit}
                      className="relative w-full max-w-md"
                    >
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fy-soft)]"
                        strokeWidth={1.75}
                      />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search leads, CG-LD refs, phones, destinations..."
                        aria-label="Global CRM search"
                        className="h-9 w-full rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] pl-9 pr-12 text-xs text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:outline-none sm:text-[13px]"
                      />
                      {searchQuery ? (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          aria-label="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--fy-muted)] hover:text-[var(--fy-ink)] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      ) : (
                        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--fy-line)] bg-[var(--fy-panel)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--fy-soft)] sm:inline-block">
                          /
                        </kbd>
                      )}
                    </form>
                  </div>

                  {/* Right Command Controls */}
                  <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                    {/* Live SSE Status Pill */}
                    <button
                      type="button"
                      onClick={reconnect}
                      title="Real-time SSE + BroadcastChannel stream status (click to reconnect)"
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                        status === "live"
                          ? "border-[var(--fy-success-bd)] bg-[var(--fy-success-bg)] text-[var(--fy-success-fg)]"
                          : status === "connecting"
                            ? "border-[var(--fy-warn-bd)] bg-[var(--fy-warn-bg)] text-[var(--fy-warn-fg)]"
                            : "border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)]",
                      )}
                    >
                      <span className="relative flex h-2 w-2">
                        {status === "live" && (
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                        )}
                        <span
                          className={cn(
                            "relative inline-flex h-2 w-2 rounded-full",
                            status === "live" && "bg-emerald-500",
                            status === "connecting" && "bg-amber-500",
                            status === "reconnecting" && "bg-rose-500",
                          )}
                        />
                      </span>
                      <span className="hidden sm:inline">
                        {status === "live"
                          ? "Live"
                          : status === "connecting"
                            ? "Syncing"
                            : "Reconnect"}
                      </span>
                      {status === "reconnecting" && (
                        <RefreshCw
                          className="h-3 w-3 animate-spin"
                          strokeWidth={1.75}
                        />
                      )}
                    </button>

                    {/* Accent Swatch Quick Selector (Desktop) */}
                    <div className="hidden xl:inline-flex items-center gap-1 rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] p-1">
                      {(Object.keys(FERNLY_ACCENTS) as AccentKey[]).map(
                        (key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setAccent(key)}
                            title={FERNLY_ACCENTS[key].label}
                            aria-label={`Accent ${FERNLY_ACCENTS[key].label}`}
                            style={{
                              backgroundColor: FERNLY_ACCENTS[key].hex,
                            }}
                            className={cn(
                              "h-4 w-4 rounded-full transition-transform cursor-pointer",
                              accent === key &&
                                "scale-110 ring-2 ring-[var(--fy-ink)] ring-offset-1 ring-offset-[var(--fy-card)]",
                            )}
                          />
                        ),
                      )}
                    </div>

                    {/* Light/Dark Toggle */}
                    <button
                      type="button"
                      onClick={toggleDark}
                      aria-label={
                        dark ? "Switch to Light Mode" : "Switch to Dark Mode"
                      }
                      title={dark ? "Light Atelier Mode" : "Dark Atelier Mode"}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-ink)] transition-colors hover:bg-[var(--fy-panel)] cursor-pointer"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {dark ? (
                          <motion.span
                            key="sun"
                            initial={
                              prefersReduced
                                ? false
                                : { opacity: 0, rotate: -45, scale: 0.8 }
                            }
                            animate={{ opacity: 1, rotate: 0, scale: 1 }}
                            exit={
                              prefersReduced
                                ? undefined
                                : { opacity: 0, rotate: 45, scale: 0.8 }
                            }
                            transition={{ duration: 0.16 }}
                          >
                            <Sun className="h-4 w-4" strokeWidth={1.75} />
                          </motion.span>
                        ) : (
                          <motion.span
                            key="moon"
                            initial={
                              prefersReduced
                                ? false
                                : { opacity: 0, rotate: 45, scale: 0.8 }
                            }
                            animate={{ opacity: 1, rotate: 0, scale: 1 }}
                            exit={
                              prefersReduced
                                ? undefined
                                : { opacity: 0, rotate: -45, scale: 0.8 }
                            }
                            transition={{ duration: 0.16 }}
                          >
                            <Moon className="h-4 w-4" strokeWidth={1.75} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>

                    {/* Notification Tray Popover */}
                    <div ref={trayRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setTrayOpen((prev) => !prev)}
                        aria-label="Open notifications tray"
                        aria-expanded={trayOpen}
                        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-ink)] transition-colors hover:bg-[var(--fy-panel)] cursor-pointer"
                      >
                        <Bell className="h-4 w-4" strokeWidth={1.75} />
                        {unreadCount > 0 && (
                          <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--fy-a)] px-1 py-0.5 text-[10px] font-bold leading-none text-white fy-nums">
                            {unreadCount > 9 ? "9+" : unreadCount}
                          </span>
                        )}
                      </button>

                      <AnimatePresence>
                        {trayOpen && (
                          <motion.div
                            initial={
                              prefersReduced
                                ? false
                                : { opacity: 0, y: 8, scale: 0.97 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={
                              prefersReduced
                                ? undefined
                                : { opacity: 0, y: 6, scale: 0.97 }
                            }
                            transition={{ duration: 0.16 }}
                            className="absolute right-0 mt-2 w-[min(92vw,370px)] overflow-hidden rounded-[20px] border border-[var(--fy-line-strong)] bg-[var(--fy-card)] shadow-[var(--fy-shadow-lg)]"
                          >
                            <div className="flex items-center justify-between border-b border-[var(--fy-line)] px-4 py-3">
                              <div>
                                <div className="text-sm font-bold text-[var(--fy-ink)]">
                                  Live Activity Tray
                                </div>
                                <div className="text-[11px] text-[var(--fy-muted)]">
                                  SSE + multi-tab CRM event feed
                                </div>
                              </div>
                              {unreadCount > 0 && (
                                <button
                                  type="button"
                                  onClick={markAllRead}
                                  className="inline-flex items-center gap-1 rounded-full bg-[var(--fy-panel)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fy-ink)] hover:bg-[var(--fy-100)] cursor-pointer"
                                >
                                  <CheckCheck
                                    className="h-3 w-3"
                                    strokeWidth={1.75}
                                  />
                                  <span>Mark all read</span>
                                </button>
                              )}
                            </div>

                            <div className="fy-scroll max-h-80 divide-y divide-[var(--fy-line)] overflow-y-auto">
                              {recentEvents.length === 0 ? (
                                <div className="px-4 py-8 text-center text-xs text-[var(--fy-muted)]">
                                  Waiting for live CRM updates. New enquiries,
                                  visa updates, and AI events appear here.
                                </div>
                              ) : (
                                recentEvents.slice(0, 12).map((evt) => {
                                  const unread = !readEventIds.has(evt.id);
                                  return (
                                    <button
                                      key={`${evt.id}-${evt.createdAt}`}
                                      type="button"
                                      onClick={() => {
                                        markEventRead(evt.id);
                                        setTrayOpen(false);
                                        router.push(
                                          getEntityRoute(
                                            evt.entity,
                                            evt.entityId,
                                          ),
                                        );
                                      }}
                                      className={cn(
                                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--fy-panel)] cursor-pointer",
                                        unread && "bg-[var(--fy-100)]/45",
                                      )}
                                    >
                                      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--fy-panel)] text-[var(--fy-700)] dark:text-[#98e8be]">
                                        <EntityGlyph entity={evt.entity} />
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="text-xs font-semibold leading-snug text-[var(--fy-ink)]">
                                            {evt.title}
                                          </p>
                                          {unread && (
                                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--fy-a)]" />
                                          )}
                                        </div>
                                        {evt.detail && (
                                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--fy-muted)]">
                                            {evt.detail}
                                          </p>
                                        )}
                                        <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--fy-soft)]">
                                          <span>{evt.actorName}</span>
                                          <span>·</span>
                                          <span>
                                            {formatRelativeTime(evt.createdAt)}
                                          </span>
                                        </div>
                                      </div>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* User Avatar & Sign Out */}
                    <div className="flex items-center gap-2 pl-1">
                      <Link
                        href="/dashboard/settings"
                        className="flex items-center gap-2 rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] py-1 pl-1 pr-2.5 transition-colors hover:bg-[var(--fy-panel)]"
                      >
                        <Avatar
                          name={currentUser.name}
                          size="xs"
                          status="online"
                        />
                        <div className="hidden text-left md:block">
                          <div className="max-w-[120px] truncate text-xs font-semibold leading-tight text-[var(--fy-ink)]">
                            {currentUser.name}
                          </div>
                          <div className="text-[10px] leading-tight text-[var(--fy-muted)]">
                            {USER_ROLE_META[currentUser.role].label}
                          </div>
                        </div>
                      </Link>

                      <button
                        type="button"
                        disabled={signingOut}
                        onClick={() => void handleSignOut()}
                        title="Sign out"
                        aria-label="Sign out"
                        className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-muted)] transition-colors hover:border-[var(--fy-danger-bd)] hover:bg-[var(--fy-danger-bg)] hover:text-[var(--fy-danger-fg)] cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </div>
              </header>

              {/* Page Content */}
              <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-6 lg:pb-10">
                {children}
              </main>
            </div>

            {/* Mobile Bottom TabBar */}
            <nav
              aria-label="Mobile CRM Navigation"
              className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--fy-line)] bg-[var(--fy-glass)] px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
            >
              <div className="grid grid-cols-5 gap-1 py-1.5">
                {mobileTabItems.map((item) => {
                  const active = isActiveRoute(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors",
                        active
                          ? "bg-[var(--fy-100)] text-[var(--fy-900)] dark:text-[#e6f7ee]"
                          : "text-[var(--fy-muted)]",
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors cursor-pointer",
                    moreOpen
                      ? "bg-[var(--fy-100)] text-[var(--fy-900)] dark:text-[#e6f7ee]"
                      : "text-[var(--fy-muted)]",
                  )}
                >
                  <Menu className="h-4 w-4" strokeWidth={1.75} />
                  <span>More</span>
                </button>
              </div>
            </nav>

            {/* Mobile "More" Drawer Sheet */}
            <AnimatePresence>
              {moreOpen && (
                <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={prefersReduced ? undefined : { opacity: 0 }}
                    onClick={() => setMoreOpen(false)}
                    className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
                  />
                  <motion.div
                    initial={prefersReduced ? false : { y: "100%" }}
                    animate={{ y: 0 }}
                    exit={prefersReduced ? undefined : { y: "100%" }}
                    transition={{ type: "spring", stiffness: 360, damping: 34 }}
                    className="relative z-10 w-full rounded-t-[26px] border-t border-[var(--fy-line-strong)] bg-[var(--fy-card)] px-5 pb-8 pt-4 shadow-[var(--fy-shadow-lg)]"
                  >
                    <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--fy-line-strong)]" />
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          name={currentUser.name}
                          size="sm"
                          status="online"
                        />
                        <div>
                          <div className="text-sm font-bold text-[var(--fy-ink)]">
                            {currentUser.name}
                          </div>
                          <div className="text-xs text-[var(--fy-muted)]">
                            {currentUser.email}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMoreOpen(false)}
                        aria-label="Close menu"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] text-[var(--fy-muted)]"
                      >
                        <X className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {
                          href: "/dashboard/bookings",
                          label: "Bookings",
                          icon: PlaneTakeoff,
                        },
                        {
                          href: "/dashboard/packages",
                          label: "Packages",
                          icon: Compass,
                        },
                        ...(canManageTeam
                          ? [
                              {
                                href: "/dashboard/team",
                                label: "Team & Access",
                                icon: ShieldCheck,
                              },
                            ]
                          : []),
                        {
                          href: "/dashboard/settings",
                          label: "Settings",
                          icon: SlidersHorizontal,
                        },
                      ].map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMoreOpen(false)}
                            className={cn(
                              "flex items-center gap-2.5 rounded-2xl border border-[var(--fy-line)] px-3.5 py-3 text-sm font-semibold transition-colors",
                              isActiveRoute(item.href)
                                ? "border-[var(--fy-a)] bg-[var(--fy-100)] text-[var(--fy-900)] dark:text-[#e6f7ee]"
                                : "bg-[var(--fy-panel)] text-[var(--fy-ink)]",
                            )}
                          >
                            <Icon
                              className="h-4 w-4 text-[var(--fy-a)]"
                              strokeWidth={1.75}
                            />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3.5 py-2.5">
                      <span className="text-xs font-semibold text-[var(--fy-ink)]">
                        Palette Accent
                      </span>
                      <div className="flex items-center gap-2">
                        {(Object.keys(FERNLY_ACCENTS) as AccentKey[]).map(
                          (key) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setAccent(key)}
                              aria-label={FERNLY_ACCENTS[key].label}
                              style={{
                                backgroundColor: FERNLY_ACCENTS[key].hex,
                              }}
                              className={cn(
                                "h-5 w-5 rounded-full transition-transform",
                                accent === key &&
                                  "scale-110 ring-2 ring-[var(--fy-ink)] ring-offset-2 ring-offset-[var(--fy-panel)]",
                              )}
                            />
                          ),
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={() => void handleSignOut()}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--fy-danger-fg)]"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.75} />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* Global Real-Time Toast Banner */}
            <AnimatePresence>
              {toastEvent && (
                <motion.div
                  key={`${toastEvent.id}-${toastEvent.createdAt}`}
                  initial={
                    prefersReduced ? false : { opacity: 0, y: 24, scale: 0.96 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReduced ? undefined : { opacity: 0, y: 16, scale: 0.96 }
                  }
                  transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  className="fixed bottom-20 right-4 z-50 w-[min(92vw,380px)] rounded-[20px] border border-[var(--fy-line-strong)] bg-[var(--fy-card)] p-4 shadow-[var(--fy-shadow-lg)] lg:bottom-6 lg:right-6"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--fy-100)] text-[var(--fy-700)] dark:text-[#98e8be]">
                      <EntityGlyph entity={toastEvent.entity} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <StatusPill tone="success" dot>
                          Live Sync · {toastEvent.entity}
                        </StatusPill>
                        <button
                          type="button"
                          onClick={() => setToastEvent(null)}
                          aria-label="Dismiss alert"
                          className="rounded-full p-1 text-[var(--fy-soft)] hover:text-[var(--fy-ink)] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-[var(--fy-ink)]">
                        {toastEvent.title}
                      </p>
                      {toastEvent.detail && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--fy-muted)]">
                          {toastEvent.detail}
                        </p>
                      )}
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-[var(--fy-soft)]">
                          by {toastEvent.actorName}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            markEventRead(toastEvent.id);
                            setToastEvent(null);
                            router.push(
                              getEntityRoute(
                                toastEvent.entity,
                                toastEvent.entityId,
                              ),
                            );
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--fy-100)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fy-900)] hover:opacity-90 dark:text-[#e6f7ee] cursor-pointer"
                        >
                          <span>Inspect</span>
                          <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </CrmShellContext.Provider>
      </CrmRealtimeContext.Provider>
    </CrmThemeContext.Provider>
  );
}
