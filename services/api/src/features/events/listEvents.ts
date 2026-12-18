// OWNER: Part B
import { ok } from "../../lib/errors";
import { toEvent } from "../../lib/access";
import { eventPk, META, userPk } from "../../lib/keys";
import type { EventMeta } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId }) => {
  const store = getStore();
  const pointers = await store.query(userPk(userId), "EVENT#");
  const events = [];
  for (const p of pointers) {
    const meta = await store.get<EventMeta>(eventPk(p.sk.slice("EVENT#".length)), META);
    if (meta) events.push(toEvent(meta, userId));
  }
  return ok({ events });
};
