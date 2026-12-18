// OWNER: Part B. Cancelling keeps the previous valid draw exactly as it was.
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import { eventPk } from "../../lib/keys";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  if (event.status !== "RECOVERY_PENDING") throw new AppError("INVALID_STATE", "No recovery is pending");
  const store = getStore();
  const previews = await store.query(eventPk(eventId), "PREVIEW#");
  if (previews.length) await store.transact(previews.map((p) => ({ type: "delete" as const, pk: p.pk, sk: p.sk })));
  return ok({ ok: true });
};
