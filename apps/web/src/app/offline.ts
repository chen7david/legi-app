import Dexie, { type EntityTable } from "dexie";

export type OutboxEntry = {
  id: string;
  operation: "quickTransaction";
  payload: unknown;
  createdAt: string;
};

export const offlineDb = new Dexie("legi") as Dexie & {
  outbox: EntityTable<OutboxEntry, "id">;
};

offlineDb.version(1).stores({
  outbox: "id,operation,createdAt",
});

export async function queueMutation(entry: OutboxEntry): Promise<void> {
  await offlineDb.outbox.put(entry);
}
