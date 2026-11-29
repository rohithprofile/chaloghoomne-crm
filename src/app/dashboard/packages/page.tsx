"use client";

import {
  AlertCircle,
  Clock,
  Compass,
  Edit3,
  Globe,
  Loader2,
  MapPin,
  Plus,
  Stamp,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useCrmRealtime, useCrmShell } from "@/components/crm/CrmShell";
import {
  ApiClientError,
  apiFetch,
  unwrapEntity,
  unwrapList,
  type TourPackageRecord,
} from "@/components/crm/crm-format";
import {
  Card,
  Magnetic,
  ModalDialog,
  Seg,
  StatusPill,
  Switch,
  ViewHead,
} from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import { formatInr } from "@/lib/utils";
import type { PackageCategoryType } from "@/types/crm";

type CategoryFilter = "ALL" | PackageCategoryType;

const IMAGE_PRESETS = [
  "/images/pkg-dubai.png",
  "/images/pkg-bali.png",
  "/images/pkg-europe.png",
  "/images/pkg-kashmir.png",
  "/images/pkg-kerala.png",
  "/images/pkg-ladakh.png",
];

const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none";

function slugifyTitle(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function PackagesPage() {
  const { searchQuery } = useCrmShell();
  const { lastEvent } = useCrmRealtime();

  const [packages, setPackages] = useState<TourPackageRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<TourPackageRecord | null>(null);

  const loadPackages = useCallback(async () => {
    try {
      const res = await apiFetch<unknown>("/api/packages");
      setPackages(unwrapList<TourPackageRecord>(res, ["packages"]));
      setErrorMsg(null);
    } catch {
      setErrorMsg("Unable to load tour packages.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPackages();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadPackages]);

  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.entity === "PACKAGE") {
      const timer = window.setTimeout(() => {
        void loadPackages();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [lastEvent, loadPackages]);

  const filteredPackages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return packages.filter((pkg) => {
      if (categoryFilter !== "ALL" && pkg.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        pkg.title.toLowerCase().includes(q) ||
        pkg.destination.toLowerCase().includes(q) ||
        pkg.country.toLowerCase().includes(q)
      );
    });
  }, [packages, categoryFilter, searchQuery]);

  const handleToggleActive = async (pkg: TourPackageRecord, next: boolean) => {
    setActionError(null);
    setPackages((prev) =>
      prev.map((item) =>
        item.id === pkg.id ? { ...item, isActive: next } : item,
      ),
    );
    try {
      await apiFetch<unknown>(`/api/packages/${pkg.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: next }),
      });
      broadcastLocalSync({
        entity: "PACKAGE",
        action: "UPDATED",
        entityId: pkg.id,
        title: `${pkg.title} ${next ? "activated" : "paused"}`,
      });
    } catch {
      void loadPackages();
    }
  };

  const handleDeletePackage = async (pkg: TourPackageRecord) => {
    setActionError(null);
    try {
      await apiFetch<unknown>(`/api/packages/${pkg.id}`, {
        method: "DELETE",
      });
      setPackages((prev) => prev.filter((item) => item.id !== pkg.id));
      broadcastLocalSync({
        entity: "PACKAGE",
        action: "DELETED",
        entityId: pkg.id,
        title: `Removed package ${pkg.title}`,
      });
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to delete tour package.",
      );
    }
  };

  return (
    <div className="space-y-5">
      <ViewHead
        eyebrow="Curated Inventory & Visa SLAs"
        title="Tour Packages"
        subtitle="Manage domestic and international itineraries synchronized directly with the public storefront and AI WhatsApp Reply Studio."
        actions={
          <Magnetic>
            <button
              type="button"
              onClick={() => {
                setEditingPkg(null);
                setModalOpen(true);
              }}
              className="fy-primary px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Add Package</span>
            </button>
          </Magnetic>
        }
      />

      <Seg
        value={categoryFilter}
        onChange={setCategoryFilter}
        layoutId="packages-cat-seg"
        options={[
          { value: "ALL", label: "All Escapes", count: packages.length },
          {
            value: "INTERNATIONAL",
            label: "International",
            count: packages.filter((p) => p.category === "INTERNATIONAL")
              .length,
          },
          {
            value: "DOMESTIC",
            label: "Domestic",
            count: packages.filter((p) => p.category === "DOMESTIC").length,
          },
        ]}
      />

      {(errorMsg || actionError) && (
        <div className="flex items-start gap-2 rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs text-[var(--fy-danger-fg)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{actionError ?? errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)] py-16 text-center text-sm text-[var(--fy-muted)]">
          Loading packages catalog...
        </div>
      ) : filteredPackages.length === 0 ? (
        <Card className="py-14 text-center">
          <Compass
            className="mx-auto h-8 w-8 text-[var(--fy-soft)]"
            strokeWidth={1.75}
          />
          <h3 className="mt-2 text-sm font-bold text-[var(--fy-ink)]">
            No tour packages match
          </h3>
          <p className="mt-1 text-xs text-[var(--fy-muted)]">
            Add a new package or clear your search filter.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredPackages.map((pkg) => (
            <Card
              key={pkg.id}
              padding="none"
              className="flex flex-col overflow-hidden"
            >
              <div className="relative h-44 w-full overflow-hidden bg-[var(--fy-panel)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pkg.imageUrl}
                  alt={pkg.title}
                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3">
                  <StatusPill
                    tone={pkg.category === "INTERNATIONAL" ? "info" : "success"}
                  >
                    <Globe className="h-3 w-3" strokeWidth={1.75} />
                    {pkg.category}
                  </StatusPill>
                  {pkg.visaRequired && (
                    <StatusPill tone="warn" dot>
                      <Stamp className="h-3 w-3" strokeWidth={1.75} />
                      Visa · {pkg.defaultVisaSlaDays}d SLA
                    </StatusPill>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-[var(--fy-ink)]">
                        {pkg.title}
                      </h3>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[var(--fy-muted)]">
                        <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {pkg.destination}, {pkg.country}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-lg font-extrabold text-[var(--fy-ink)] fy-nums">
                        {formatInr(pkg.basePriceInr)}
                      </div>
                      <div className="inline-flex items-center gap-1 text-[11px] text-[var(--fy-muted)] fy-nums">
                        <Clock className="h-3 w-3" strokeWidth={1.75} />
                        {pkg.durationDays}D / {pkg.durationNights}N
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {pkg.inclusions.slice(0, 4).map((inc, i) => (
                      <span
                        key={i}
                        className="rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-2.5 py-0.5 text-[11px] text-[var(--fy-ink-2)]"
                      >
                        {inc}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--fy-line)] pt-3">
                  <Switch
                    size="sm"
                    checked={pkg.isActive}
                    onCheckedChange={(checked) =>
                      void handleToggleActive(pkg, checked)
                    }
                    label={pkg.isActive ? "Storefront Active" : "Hidden"}
                  />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPkg(pkg);
                        setModalOpen(true);
                      }}
                      className="fy-ghost px-3 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePackage(pkg)}
                      aria-label={`Delete ${pkg.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-muted)] hover:border-[var(--fy-danger-bd)] hover:text-[var(--fy-danger-fg)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingPkg(null);
        }}
        maxWidth="lg"
        title={
          editingPkg ? `Edit Package · ${editingPkg.title}` : "New Tour Package"
        }
        subtitle="Changes synchronize across the public storefront and AI quote grounding"
      >
        <PackageFormBody
          key={editingPkg?.id ?? "new-package"}
          initialPkg={editingPkg}
          onClose={() => {
            setModalOpen(false);
            setEditingPkg(null);
          }}
          onSaved={() => void loadPackages()}
        />
      </ModalDialog>
    </div>
  );
}

function PackageFormBody({
  initialPkg,
  onClose,
  onSaved,
}: {
  initialPkg: TourPackageRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(initialPkg?.title ?? "");
  const [slug, setSlug] = useState(initialPkg?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialPkg));
  const [category, setCategory] = useState<PackageCategoryType>(
    initialPkg?.category ?? "INTERNATIONAL",
  );
  const [destination, setDestination] = useState(initialPkg?.destination ?? "");
  const [country, setCountry] = useState(initialPkg?.country ?? "");
  const [durationDays, setDurationDays] = useState(
    String(initialPkg?.durationDays ?? 5),
  );
  const [durationNights, setDurationNights] = useState(
    String(initialPkg?.durationNights ?? 4),
  );
  const [basePriceInr, setBasePriceInr] = useState(
    String(initialPkg?.basePriceInr ?? 54999),
  );
  const [visaRequired, setVisaRequired] = useState(
    initialPkg?.visaRequired ?? true,
  );
  const [defaultVisaSlaDays, setDefaultVisaSlaDays] = useState(
    String(initialPkg?.defaultVisaSlaDays ?? 4),
  );
  const [imageUrl, setImageUrl] = useState(
    initialPkg?.imageUrl ?? IMAGE_PRESETS[0],
  );
  const [inclusionsText, setInclusionsText] = useState(
    (initialPkg?.inclusions ?? [
      "4-star hotel with daily breakfast",
      "Airport private return transfers",
    ]).join("\n"),
  );
  const [highlightsText, setHighlightsText] = useState(
    (initialPkg?.itineraryHighlights ?? [
      "Day 1: Arrival & sunset orientation",
      "Day 2: Guided city highlights tour",
    ]).join("\n"),
  );
  const [isActive, setIsActive] = useState(initialPkg?.isActive ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const inclusions = inclusionsText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    const itineraryHighlights = highlightsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (inclusions.length === 0 || itineraryHighlights.length === 0) {
      setErrorMsg("Provide at least one inclusion and one itinerary highlight.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const payload = {
        title: title.trim(),
        slug: (slug.trim() || slugifyTitle(title)).toLowerCase(),
        category,
        destination: destination.trim(),
        country: country.trim(),
        durationDays: Math.max(1, Number.parseInt(durationDays, 10) || 1),
        durationNights: Math.max(0, Number.parseInt(durationNights, 10) || 0),
        basePriceInr: Math.max(0, Number.parseInt(basePriceInr, 10) || 0),
        visaRequired,
        defaultVisaSlaDays: visaRequired
          ? Math.max(0, Number.parseInt(defaultVisaSlaDays, 10) || 4)
          : 0,
        inclusions,
        itineraryHighlights,
        imageUrl: imageUrl.trim(),
        isActive,
      };

      const res = initialPkg
        ? await apiFetch<unknown>(`/api/packages/${initialPkg.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await apiFetch<unknown>("/api/packages", {
            method: "POST",
            body: JSON.stringify(payload),
          });

      const saved = unwrapEntity<TourPackageRecord>(res, ["package"]);
      broadcastLocalSync({
        entity: "PACKAGE",
        action: initialPkg ? "UPDATED" : "CREATED",
        entityId: saved.id,
        title: `${saved.title} saved`,
        detail: formatInr(saved.basePriceInr),
      });
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to save tour package.",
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Package Title *
          </label>
          <input
            required
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) {
                setSlug(slugifyTitle(e.target.value));
              }
            }}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Slug (lowercase hyphens) *
          </label>
          <input
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Category
          </label>
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as PackageCategoryType)
            }
            className={INPUT_CLASS}
          >
            <option value="INTERNATIONAL">International</option>
            <option value="DOMESTIC">Domestic</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Base Price (INR) *
          </label>
          <input
            type="number"
            min={0}
            required
            value={basePriceInr}
            onChange={(e) => setBasePriceInr(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Destination *
          </label>
          <input
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Country *
          </label>
          <input
            required
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
              Days
            </label>
            <input
              type="number"
              min={1}
              max={90}
              required
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
              Nights
            </label>
            <input
              type="number"
              min={0}
              max={90}
              required
              value={durationNights}
              onChange={(e) => setDurationNights(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Visa SLA (Days)
          </label>
          <input
            type="number"
            min={0}
            max={180}
            disabled={!visaRequired}
            value={defaultVisaSlaDays}
            onChange={(e) => setDefaultVisaSlaDays(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3 sm:grid-cols-2">
        <Switch
          size="sm"
          checked={visaRequired}
          onCheckedChange={setVisaRequired}
          label="Visa Required"
          description="Auto-creates draft visa checklist on enquiry"
        />
        <Switch
          size="sm"
          checked={isActive}
          onCheckedChange={setIsActive}
          label="Published on Storefront"
          description="Visible on public landing catalog"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Image Asset Path *
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            required
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className={INPUT_CLASS}
          />
          <select
            aria-label="Choose local package image"
            value={IMAGE_PRESETS.includes(imageUrl) ? imageUrl : ""}
            onChange={(e) => {
              if (e.target.value) setImageUrl(e.target.value);
            }}
            className="rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-xs text-[var(--fy-ink)]"
          >
            <option value="">Presets...</option>
            {IMAGE_PRESETS.map((src) => (
              <option key={src} value={src}>
                {src.replace("/images/", "")}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Inclusions (one per line) *
          </label>
          <textarea
            rows={4}
            required
            value={inclusionsText}
            onChange={(e) => setInclusionsText(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Itinerary Highlights (one per line) *
          </label>
          <textarea
            rows={4}
            required
            value={highlightsText}
            onChange={(e) => setHighlightsText(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-[var(--fy-line)] pt-3">
        <button type="button" onClick={onClose} className="fy-ghost px-4 py-2 text-xs">
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="fy-primary px-5 py-2 text-xs">
          {submitting && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
          )}
          <span>{initialPkg ? "Save Package" : "Create Package"}</span>
        </button>
      </div>
    </form>
  );
}
