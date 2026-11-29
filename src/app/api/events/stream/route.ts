import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { subscribeRealtimeEvents } from "@/lib/realtime/bus";
import { serializeCrmEvent } from "@/app/api/_helpers";
import type { CrmEventItem } from "@/types/crm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const POLL_INTERVAL_MS = 1000;
const HEARTBEAT_INTERVAL_MS = 15_000;
const MAX_SENT_CACHE = 500;

function formatSseEvent(evt: CrmEventItem): string {
  return `id: ${evt.id}\nevent: crm-event\ndata: ${JSON.stringify(evt)}\n\n`;
}

export async function GET(req: Request): Promise<Response> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const { searchParams } = new URL(req.url);
  const rawSince =
    searchParams.get("since") ?? req.headers.get("last-event-id") ?? "0";
  const parsedSince = Number.parseInt(rawSince, 10);
  const initialSince =
    Number.isFinite(parsedSince) && parsedSince > 0 ? parsedSince : 0;

  const encoder = new TextEncoder();
  let cleanupRef: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let dbCursor = initialSince;
      let polling = false;
      const sentIds = new Set<number>();

      let unsubscribe: (() => void) | null = null;
      let pollTimer: ReturnType<typeof setInterval> | null = null;
      let pingTimer: ReturnType<typeof setInterval> | null = null;

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        req.signal.removeEventListener("abort", cleanup);
        try {
          controller.close();
        } catch {
          // Stream may already be closed
        }
      };

      cleanupRef = cleanup;

      const enqueueRaw = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      const pushEvent = (evt: CrmEventItem) => {
        if (closed || sentIds.has(evt.id)) {
          return;
        }
        sentIds.add(evt.id);
        if (sentIds.size > MAX_SENT_CACHE) {
          const oldest = sentIds.values().next().value;
          if (typeof oldest === "number") {
            sentIds.delete(oldest);
          }
        }
        enqueueRaw(formatSseEvent(evt));
      };

      req.signal.addEventListener("abort", cleanup);

      // Subscribe before initial DB replay so concurrent emissions aren't missed
      unsubscribe = subscribeRealtimeEvents((evt) => {
        pushEvent(evt);
      });

      enqueueRaw(": connected\n\n");

      try {
        const replayRows =
          initialSince > 0
            ? await prisma.crmEvent.findMany({
                where: { id: { gt: initialSince } },
                orderBy: { id: "asc" },
                take: 15,
              })
            : (
                await prisma.crmEvent.findMany({
                  orderBy: { id: "desc" },
                  take: 15,
                })
              ).reverse();

        for (const row of replayRows) {
          if (row.id > dbCursor) {
            dbCursor = row.id;
          }
          pushEvent(serializeCrmEvent(row));
        }
      } catch (error) {
        console.error("[API:events/stream] Initial replay failed:", error);
      }

      if (closed) {
        return;
      }

      // Multi-instance / cross-process PostgreSQL fallback poller
      pollTimer = setInterval(() => {
        if (closed || polling) return;
        polling = true;

        void prisma.crmEvent
          .findMany({
            where: { id: { gt: dbCursor } },
            orderBy: { id: "asc" },
            take: 50,
          })
          .then((rows) => {
            for (const row of rows) {
              if (row.id > dbCursor) {
                dbCursor = row.id;
              }
              pushEvent(serializeCrmEvent(row));
            }
          })
          .catch((error) => {
            console.error("[API:events/stream] Poller error:", error);
          })
          .finally(() => {
            polling = false;
          });
      }, POLL_INTERVAL_MS);

      pingTimer = setInterval(() => {
        enqueueRaw(": ping\n\n");
      }, HEARTBEAT_INTERVAL_MS);
    },
    cancel() {
      cleanupRef?.();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
