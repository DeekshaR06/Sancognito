// OWNER: Part B. A person can only ever read their own profile.
import type { ProfileView } from "@santashift/contracts";
import { getMissingProfileFields } from "@santashift/contracts";
import { access, eventIdParam, getMember } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const { event } = await access(eventId, userId);
  const member = await getMember(eventId, userId);
  if (!member) throw new AppError("NOT_FOUND", "You are not a participant in this event");
  const view: ProfileView = {
    profile: member.profile, status: member.status,
    missing: getMissingProfileFields(member.profile, { minBudget: event.minBudget, maxBudget: event.maxBudget }),
  };
  return ok(view);
};
