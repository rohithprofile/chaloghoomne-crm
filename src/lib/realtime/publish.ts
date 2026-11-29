import type { CrmAction, CrmEntity, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { emitRealtimeEvent } from "@/lib/realtime/bus";
import type { CrmEventItem } from "@/types/crm";

export interface PublishCrmEventInput {
  entity: CrmEntity;
  action: CrmAction;
  entityId: string;
  title: string;
  detail?: string;
  actorName: string;
}

export async function publishCrmEvent(
  input: PublishCrmEventInput,
  tx?: Prisma.TransactionClient,
): Promise<CrmEventItem> {
  const db = tx ?? prisma;
  const created = await db.crmEvent.create({
    data: {
      entity: input.entity,
      action: input.action,
      entityId: input.entityId,
      title: input.title,
      detail: input.detail ?? null,
      actorName: input.actorName,
    },
  });

  const item: CrmEventItem = {
    id: created.id,
    entity: created.entity,
    action: created.action,
    entityId: created.entityId,
    title: created.title,
    detail: created.detail ?? null,
    actorName: created.actorName,
    createdAt: created.createdAt.toISOString(),
  };

  emitRealtimeEvent(item);
  return item;
}
