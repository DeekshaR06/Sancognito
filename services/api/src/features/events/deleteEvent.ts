// OWNER: Part B. The organizer deletes the whole event and everything stored for it.
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { deleteEventData } from "../../lib/deletion";
import { ok } from "../../lib/errors";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  await deleteEventData(eventId, event.organizerId);
  return ok({ ok: true });
};
