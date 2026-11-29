import { NextResponse } from "next/server";
import {
  BookingStatus,
  FollowUpStatus,
  LeadStatus,
  VisaStatus,
} from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  enrichVisaRecord,
  handleRouteError,
  isDubaiOrUae,
  serializeCrmEvent,
} from "@/app/api/_helpers";
import type { BarDatum } from "@/components/ui/fernly-charts";
import type { DashboardStatsPayload, LeadStatusType } from "@/types/crm";

export const dynamic = "force-dynamic";

function toLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function GET(): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const sevenDaysAgoStart = new Date(startOfToday);
    sevenDaysAgoStart.setDate(sevenDaysAgoStart.getDate() - 6);

    const [
      leadStatusGroups,
      totalBookings,
      confirmedOrActiveBookings,
      revenueAggregate,
      overdueFollowUps,
      dueTodayFollowUps,
      upcomingFollowUps,
      completedFollowUps,
      urgentFollowUps,
      allVisas,
      recentLeadsForActivity,
      recentVisasForActivity,
      recentEventRows,
    ] = await Promise.all([
      prisma.lead.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.booking.count(),
      prisma.booking.count({
        where: {
          bookingStatus: {
            in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS],
          },
        },
      }),
      prisma.booking.aggregate({
        where: {
          bookingStatus: { not: BookingStatus.CANCELLED },
        },
        _sum: {
          totalAmountInr: true,
          paidAmountInr: true,
        },
      }),
      prisma.followUp.count({
        where: {
          status: FollowUpStatus.PENDING,
          scheduledAt: { lt: now },
        },
      }),
      prisma.followUp.count({
        where: {
          status: FollowUpStatus.PENDING,
          scheduledAt: { gte: now, lte: endOfToday },
        },
      }),
      prisma.followUp.count({
        where: {
          status: FollowUpStatus.PENDING,
          scheduledAt: { gt: endOfToday },
        },
      }),
      prisma.followUp.count({
        where: {
          status: FollowUpStatus.COMPLETED,
        },
      }),
      prisma.followUp.findMany({
        where: {
          status: FollowUpStatus.PENDING,
          scheduledAt: { lte: endOfToday },
        },
        include: {
          lead: {
            select: {
              id: true,
              referenceCode: true,
              customerName: true,
              phone: true,
              whatsappNumber: true,
              email: true,
              destinationInterest: true,
              status: true,
              travelDate: true,
              travelersCount: true,
            },
          },
          assignedTo: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },
        },
        orderBy: { scheduledAt: "asc" },
        take: 5,
      }),
      prisma.visaApplication.findMany({
        include: {
          lead: {
            select: {
              id: true,
              referenceCode: true,
              customerName: true,
              phone: true,
              whatsappNumber: true,
              email: true,
              destinationInterest: true,
              status: true,
              travelDate: true,
              travelersCount: true,
            },
          },
          handledBy: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },
        },
        orderBy: [{ travelDate: "asc" }, { createdAt: "desc" }],
      }),
      prisma.lead.findMany({
        where: { createdAt: { gte: sevenDaysAgoStart } },
        select: { createdAt: true },
      }),
      prisma.visaApplication.findMany({
        where: { createdAt: { gte: sevenDaysAgoStart } },
        select: { createdAt: true },
      }),
      prisma.crmEvent.findMany({
        orderBy: { id: "desc" },
        take: 15,
      }),
    ]);

    const byStatus: Record<LeadStatusType, number> = {
      NEW_ENQUIRY: 0,
      CONTACTED: 0,
      QUOTED: 0,
      NEGOTIATING: 0,
      BOOKED: 0,
      LOST: 0,
    };

    for (const group of leadStatusGroups) {
      byStatus[group.status] = group._count._all;
    }

    const totalLeads = Object.values(byStatus).reduce(
      (sum, count) => sum + count,
      0,
    );
    const bookedLeads = byStatus[LeadStatus.BOOKED];
    const lostLeads = byStatus[LeadStatus.LOST];
    const activeLeads = Math.max(0, totalLeads - bookedLeads - lostLeads);
    const conversionRatePct =
      totalLeads > 0 ? Math.round((bookedLeads / totalLeads) * 1000) / 10 : 0;

    const totalRevenueInr = revenueAggregate._sum.totalAmountInr ?? 0;
    const collectedInr = revenueAggregate._sum.paidAmountInr ?? 0;
    const pendingBalanceInr = Math.max(0, totalRevenueInr - collectedInr);

    const enrichedVisas = allVisas.map((visa) => enrichVisaRecord(visa, now));

    let dubaiSlaWatch = 0;
    let correction48hAlerts = 0;
    let blacklistHolds = 0;
    let otbPending = 0;
    let approvedVisas = 0;
    let inProgressVisas = 0;
    let pendingDocsVisas = 0;
    let slaBreachedVisas = 0;

    for (const visa of enrichedVisas) {
      const isTerminal =
        visa.status === VisaStatus.APPROVED ||
        visa.status === VisaStatus.REJECTED;

      if (!isTerminal && isDubaiOrUae(visa.country)) {
        dubaiSlaWatch += 1;
      }
      if (
        !isTerminal &&
        (visa.compliance.isWithin48hWindow || visa.compliance.isCorrectionLate)
      ) {
        correction48hAlerts += 1;
      }
      if (visa.status === VisaStatus.BLACKLIST_HOLD) {
        blacklistHolds += 1;
      }
      if (
        visa.status !== VisaStatus.REJECTED &&
        visa.otbRequired &&
        !visa.otbCleared
      ) {
        otbPending += 1;
      }
      if (visa.status === VisaStatus.APPROVED) {
        approvedVisas += 1;
      } else if (
        visa.status === VisaStatus.UNDER_REVIEW ||
        visa.status === VisaStatus.SUBMITTED_TO_EMBASSY
      ) {
        inProgressVisas += 1;
      } else if (visa.status === VisaStatus.DOCUMENTS_PENDING) {
        pendingDocsVisas += 1;
      }
      if (visa.compliance.isSlaBreached) {
        slaBreachedVisas += 1;
      }
    }

    const visaPriorityScore = (
      visa: (typeof enrichedVisas)[number],
    ): number => {
      if (visa.compliance.isCorrectionLate) return 0;
      if (visa.compliance.isWithin48hWindow) return 1;
      if (visa.status === VisaStatus.BLACKLIST_HOLD) return 2;
      if (visa.compliance.isSlaBreached) return 3;
      if (visa.otbRequired && !visa.otbCleared) return 4;
      return 5;
    };

    const urgentVisas = enrichedVisas
      .filter((visa) => {
        const isTerminal =
          visa.status === VisaStatus.APPROVED ||
          visa.status === VisaStatus.REJECTED;
        if (isTerminal) return false;
        return (
          visa.compliance.isWithin48hWindow ||
          visa.compliance.isCorrectionLate ||
          visa.compliance.isSlaBreached ||
          visa.status === VisaStatus.BLACKLIST_HOLD ||
          (visa.otbRequired && !visa.otbCleared)
        );
      })
      .sort((a, b) => visaPriorityScore(a) - visaPriorityScore(b))
      .slice(0, 5);

    const activityCounts = new Map<string, number>();
    for (const item of recentLeadsForActivity) {
      const key = toLocalDayKey(item.createdAt);
      activityCounts.set(key, (activityCounts.get(key) ?? 0) + 1);
    }
    for (const item of recentVisasForActivity) {
      const key = toLocalDayKey(item.createdAt);
      activityCounts.set(key, (activityCounts.get(key) ?? 0) + 1);
    }

    const dayEntries: Array<{
      label: string;
      full: string;
      value: number;
      isToday: boolean;
    }> = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const dayDate = new Date(startOfToday);
      dayDate.setDate(dayDate.getDate() - offset);
      const key = toLocalDayKey(dayDate);
      const value = activityCounts.get(key) ?? 0;

      dayEntries.push({
        label: dayDate.toLocaleDateString("en-IN", { weekday: "short" }),
        full: dayDate.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        }),
        value,
        isToday: offset === 0,
      });
    }

    const maxActivity = Math.max(1, ...dayEntries.map((entry) => entry.value));
    const weeklyActivity: BarDatum[] = dayEntries.map((entry) => {
      let kind: BarDatum["kind"];
      if (entry.value === 0) {
        kind = "plan";
      } else if (entry.value === maxActivity || entry.isToday) {
        kind = "dark";
      } else if (entry.value >= maxActivity * 0.5) {
        kind = "mid";
      } else {
        kind = "light";
      }

      return {
        label: entry.label,
        full: entry.full,
        value: entry.value,
        kind,
      };
    });

    const recentEvents = recentEventRows.map(serializeCrmEvent);
    const latestEventId = recentEvents[0]?.id ?? 0;

    const payload: DashboardStatsPayload & {
      weeklyActivity: BarDatum[];
      urgentFollowUps: typeof urgentFollowUps;
      urgentVisas: typeof urgentVisas;
    } = {
      leads: {
        total: totalLeads,
        active: activeLeads,
        booked: bookedLeads,
        lost: lostLeads,
        conversionRatePct,
        byStatus,
      },
      revenue: {
        totalBookings,
        confirmedOrActiveBookings,
        totalRevenueInr,
        collectedInr,
        pendingBalanceInr,
      },
      followUps: {
        overdue: overdueFollowUps,
        dueToday: dueTodayFollowUps,
        upcoming: upcomingFollowUps,
        completed: completedFollowUps,
        pendingTotal:
          overdueFollowUps + dueTodayFollowUps + upcomingFollowUps,
      },
      visas: {
        total: enrichedVisas.length,
        dubaiSlaWatch,
        correction48hAlerts,
        blacklistHolds,
        otbPending,
        approved: approvedVisas,
        inProgress: inProgressVisas,
        pendingDocs: pendingDocsVisas,
        slaBreached: slaBreachedVisas,
      },
      recentEvents,
      latestEventId,
      generatedAt: now.toISOString(),
      weeklyActivity,
      urgentFollowUps,
      urgentVisas,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/dashboard/stats");
  }
}
