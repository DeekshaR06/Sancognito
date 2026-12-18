// OWNER: Part B. The organizer closes the exchange (for example when recovery is impossible).
import { eventIdParam, requireOrganizer, toEvent } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import type { EventMeta } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const event = await requireOrganizer(eventIdParam(params), userId);
  if (event.status === "COMPLETED" || event.status === "CANCELLED") throw new AppError("INVALID_STATE", "This exchange has already ended");
  const updated: EventMeta = { ...event, status: "CANCELLED", stateVersion: event.stateVersion + 1 };
  try {
    await getStore().transact([{ type: "put", item: updated, cond: { attr: "stateVersion", equals: event.stateVersion } }]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "The event changed; please reload");
    throw e;
  }
  return ok(toEvent(updated, userId));
};
