import { EventEmitter } from "node:events";
import type { CrmEventItem } from "@/types/crm";

const CRM_REALTIME_CHANNEL = "crm-event";

const globalForBus = globalThis as unknown as {
  __cgRealtimeBus?: EventEmitter;
};

function getRealtimeBus(): EventEmitter {
  if (!globalForBus.__cgRealtimeBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(0);
    globalForBus.__cgRealtimeBus = emitter;
  }
  return globalForBus.__cgRealtimeBus;
}

export function emitRealtimeEvent(event: CrmEventItem): void {
  getRealtimeBus().emit(CRM_REALTIME_CHANNEL, event);
}

export function subscribeRealtimeEvents(
  listener: (event: CrmEventItem) => void,
): () => void {
  const bus = getRealtimeBus();
  bus.on(CRM_REALTIME_CHANNEL, listener);
  return () => {
    bus.off(CRM_REALTIME_CHANNEL, listener);
  };
}
