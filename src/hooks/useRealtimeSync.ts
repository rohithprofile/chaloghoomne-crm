"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CrmEventItem } from "@/types/crm";

export const CRM_BROADCAST_CHANNEL = "chaloghoomne-crm";

export type RealtimeSyncStatus = "live" | "connecting" | "reconnecting";

export interface UseRealtimeSyncOptions {
  enabled?: boolean;
  initialSince?: number;
  initialEvents?: CrmEventItem[];
  maxRecent?: number;
  onSync?: (event: CrmEventItem) => void;
}

export type LocalSyncPayload = Omit<
  CrmEventItem,
  "id" | "detail" | "actorName" | "createdAt"
> &
  Partial<Pick<CrmEventItem, "id" | "detail" | "actorName" | "createdAt">>;

function normalizeIncomingEvent(raw: unknown): CrmEventItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.entity !== "string" ||
    typeof obj.action !== "string" ||
    typeof obj.title !== "string"
  ) {
    return null;
  }

  return {
    id: typeof obj.id === "number" && Number.isFinite(obj.id) ? obj.id : -Date.now(),
    entity: obj.entity as CrmEventItem["entity"],
    action: obj.action as CrmEventItem["action"],
    entityId: typeof obj.entityId === "string" ? obj.entityId : "local",
    title: obj.title,
    detail: typeof obj.detail === "string" ? obj.detail : null,
    actorName: typeof obj.actorName === "string" ? obj.actorName : "Concierge",
    createdAt:
      typeof obj.createdAt === "string"
        ? obj.createdAt
        : new Date().toISOString(),
  };
}

/**
 * Broadcasts a local CRM mutation over BroadcastChannel("chaloghoomne-crm")
 * for <5ms same-browser multi-tab synchronization (e.g., Landing -> Admin).
 */
export function broadcastLocalSync(event: LocalSyncPayload): void {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
    return;
  }

  const normalized: CrmEventItem = {
    id: typeof event.id === "number" && Number.isFinite(event.id) ? event.id : -Date.now(),
    entity: event.entity,
    action: event.action,
    entityId: event.entityId,
    title: event.title,
    detail: event.detail ?? null,
    actorName: event.actorName ?? "Concierge",
    createdAt: event.createdAt ?? new Date().toISOString(),
  };

  try {
    const channel = new BroadcastChannel(CRM_BROADCAST_CHANNEL);
    channel.postMessage({ type: "CRM_SYNC", payload: normalized });
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors in restricted browser contexts
  }
}

export function useRealtimeSync(
  optionsOrCallback?: UseRealtimeSyncOptions | ((event: CrmEventItem) => void),
) {
  const options: UseRealtimeSyncOptions =
    typeof optionsOrCallback === "function"
      ? { onSync: optionsOrCallback }
      : (optionsOrCallback ?? {});

  const {
    enabled = true,
    initialSince = 0,
    initialEvents = [],
    maxRecent = 25,
    onSync,
  } = options;

  const [status, setStatus] = useState<RealtimeSyncStatus>(
    enabled ? "connecting" : "reconnecting",
  );
  const [lastEvent, setLastEvent] = useState<CrmEventItem | null>(
    initialEvents[0] ?? null,
  );
  const [recentEvents, setRecentEvents] = useState<CrmEventItem[]>(() =>
    initialEvents.slice(0, maxRecent),
  );
  const [reconnectNonce, setReconnectNonce] = useState<number>(0);

  const onSyncRef = useRef(onSync);
  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  const seenIdsRef = useRef<Set<number>>(new Set());
  const latestIdRef = useRef<number>(initialSince);
  const attemptRef = useRef<number>(0);

  useEffect(() => {
    if (initialSince > latestIdRef.current) {
      latestIdRef.current = initialSince;
    }
    for (const evt of initialEvents) {
      if (evt.id > 0) {
        seenIdsRef.current.add(evt.id);
        if (evt.id > latestIdRef.current) {
          latestIdRef.current = evt.id;
        }
      }
    }
  }, [initialSince, initialEvents]);

  const reconnect = useCallback(() => {
    attemptRef.current = 0;
    setReconnectNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      return;
    }

    let disposed = false;
    let source: EventSource | null = null;
    let retryTimer: number | null = null;
    let channel: BroadcastChannel | null = null;

    const handleIncoming = (raw: unknown) => {
      if (disposed) return;
      const evt = normalizeIncomingEvent(raw);
      if (!evt) return;

      if (evt.id > 0) {
        if (seenIdsRef.current.has(evt.id)) {
          return;
        }
        seenIdsRef.current.add(evt.id);
        if (seenIdsRef.current.size > 500) {
          const oldest = seenIdsRef.current.values().next().value;
          if (typeof oldest === "number") {
            seenIdsRef.current.delete(oldest);
          }
        }
        if (evt.id > latestIdRef.current) {
          latestIdRef.current = evt.id;
        }
      }

      setLastEvent(evt);
      setRecentEvents((prev) => {
        const filtered =
          evt.id > 0 ? prev.filter((item) => item.id !== evt.id) : prev;
        return [evt, ...filtered].slice(0, maxRecent);
      });
      onSyncRef.current?.(evt);
    };

    const connectStream = () => {
      if (disposed) return;

      const sinceParam =
        latestIdRef.current > 0 ? `?since=${latestIdRef.current}` : "";
      const es = new EventSource(`/api/events/stream${sinceParam}`);
      source = es;

      es.onopen = () => {
        if (disposed) return;
        attemptRef.current = 0;
        setStatus("live");
      };

      const onSseMessage = (msg: MessageEvent<string>) => {
        try {
          const parsed: unknown = JSON.parse(msg.data);
          handleIncoming(parsed);
        } catch {
          // Ignore malformed SSE heartbeats or comments
        }
      };

      es.addEventListener("crm-event", onSseMessage as EventListener);
      es.onmessage = onSseMessage;

      es.onerror = () => {
        if (disposed) return;
        es.close();
        if (source === es) {
          source = null;
        }
        setStatus("reconnecting");

        const baseDelay = Math.min(30_000, 1000 * 2 ** attemptRef.current);
        const jitter = Math.floor(Math.random() * 400);
        attemptRef.current += 1;

        retryTimer = window.setTimeout(() => {
          if (!disposed) {
            setStatus("connecting");
            connectStream();
          }
        }, baseDelay + jitter);
      };
    };

    connectStream();

    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(CRM_BROADCAST_CHANNEL);
        channel.onmessage = (message: MessageEvent<unknown>) => {
          const data = message.data as
            | { type?: string; payload?: unknown }
            | undefined;
          if (data?.type === "CRM_SYNC" && data.payload) {
            handleIncoming(data.payload);
          } else {
            handleIncoming(data);
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      disposed = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      if (source) {
        source.close();
      }
      if (channel) {
        channel.close();
      }
    };
  }, [enabled, maxRecent, reconnectNonce]);

  return {
    status,
    lastEvent,
    recentEvents,
    reconnect,
  };
}
