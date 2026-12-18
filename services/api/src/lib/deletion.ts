// OWNER: Part B. Deletion helpers (delete a whole event; delete one person's data).
import { eventPk, META, notifPk, pointerSk, userPk } from "./keys";
import type { Item, MemberItem } from "./models";
import { getStore, type Op } from "./store";

async function deleteKeys(keys: { pk: string; sk: string }[]) {
  const store = getStore();
  for (let i = 0; i < keys.length; i += 25) {
    const ops: Op[] = keys.slice(i, i + 25).map((k) => ({ type: "delete", pk: k.pk, sk: k.sk }));
    await store.transact(ops);
  }
}

export async function deleteEventData(eventId: string, organizerId: string) {
  const store = getStore();
  const items = await store.query<Item>(eventPk(eventId));
  const keys: { pk: string; sk: string }[] = [];
  const userIds = new Set<string>([organizerId]);
  for (const it of items) {
    if (it.sk === META) continue;
    keys.push({ pk: it.pk, sk: it.sk });
    if (it.sk.startsWith("MEMBER#")) userIds.add((it as MemberItem).userId);
  }
  for (const uid of userIds) {
    for (const n of await store.query(notifPk(eventId, uid))) keys.push({ pk: n.pk, sk: n.sk });
    keys.push({ pk: userPk(uid), sk: pointerSk(eventId) });
  }
  // The event record goes last, so a failed run can simply be repeated.
  await deleteKeys([...keys.filter((k) => !k.pk.startsWith("USER#")), ...keys.filter((k) => k.pk.startsWith("USER#"))]);
  await deleteKeys([{ pk: eventPk(eventId), sk: META }]);
}
