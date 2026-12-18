// OWNER: Part B
import { eventIdParam, requireOrganizer, toEvent } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import type { EventMeta } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const event = await requireOrganizer(eventIdParam(params), userId);
  if (event.status !== "REGISTRATION_OPEN") throw new AppError("INVALID_STATE", "Registration is not open");
  const updated: EventMeta = { ...event, status: "REGISTRATION_CLOSED", stateVersion: event.stateVersion + 1 };
  try {
    await getStore().transact([{ type: "put", item: updated, cond: { attr: "stateVersion", equals: event.stateVersion } }]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "The event changed; please reload");
    throw e;
  }
  return ok(toEvent(updated, userId));
};
