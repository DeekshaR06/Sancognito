// OWNER: Part B. The organizer removes someone: same rules as a voluntary withdrawal.
import { eventIdParam, getMember, requireOrganizer } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import type { Handler } from "../../lib/types";
import { withdrawMember } from "../../lib/withdrawal";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  const targetId = params.userId;
  if (!targetId) throw new AppError("VALIDATION", "Missing user id");
  const member = await getMember(eventId, targetId);
  if (!member) throw new AppError("NOT_FOUND", "Participant not found");
  return ok({ status: await withdrawMember(event, member) });
};
