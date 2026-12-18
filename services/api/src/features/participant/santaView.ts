// OWNER: Part B. "What my Santa can see": the caller's own profile shaped exactly as a Santa would see it.
import { access, eventIdParam, getMember } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import { toRecipientView } from "../../lib/recipientView";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  await access(eventId, userId);
  const member = await getMember(eventId, userId);
  if (!member) throw new AppError("NOT_FOUND", "You are not a participant in this event");
  return ok(toRecipientView(member.displayName, member.profile));
};
