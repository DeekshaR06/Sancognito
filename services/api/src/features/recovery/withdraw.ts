// OWNER: Part B. A participant leaves. After the draw this starts Santa Rescue (RECOVERY_PENDING).
import { access, eventIdParam, getMember } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import type { Handler } from "../../lib/types";
import { withdrawMember } from "../../lib/withdrawal";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const { event } = await access(eventId, userId);
  const member = await getMember(eventId, userId);
  if (!member) throw new AppError("NOT_FOUND", "You are not a participant in this event");
  return ok({ status: await withdrawMember(event, member) });
};
