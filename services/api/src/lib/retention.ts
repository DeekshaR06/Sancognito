// OWNER: Part B. Retention: private data (profiles, assignments, notices, invitations) expires 30 days after the reveal.
// Event setup details (name, budget range, dates) stay, as disclosed to participants. DynamoDB TTL deletes expired items
// (it can take up to about two days after the expiry time).
import { eventPk, META, notifPk } from "./keys";
import { getStore } from "./store";

export const RETENTION_DAYS = 30;

export async function applyRetention(eventId: string, revealedAtMs: number) {
  const store = getStore();
  const expiresAt = Math.floor(revealedAtMs / 1000) + RETENTION_DAYS * 86400;
  const items = (await store.query(eventPk(eventId))).filter((i) => i.sk !== META);
  for (const m of items.filter((i) => i.sk.startsWith("MEMBER#"))) {
    const uid = String(m.userId);
    items.push(...(await store.query(notifPk(eventId, uid))));
  }
  for (let i = 0; i < items.length; i += 25) {
    await store.transact(items.slice(i, i + 25).map((item) => ({ type: "put" as const, item: { ...item, expiresAt } })));
  }
}
