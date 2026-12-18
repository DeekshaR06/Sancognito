// OWNER: Part B. After the reveal, a person learns only their own Santa.
import type { MyReveal } from "@santashift/contracts";
import { access, eventIdParam, getMember } from "../../lib/access";
import { loadAssignments } from "../../lib/assignments";
import { AppError, ok } from "../../lib/errors";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const { event } = await access(eventId, userId);
  if (event.revealStatus !== "REVEALED") throw new AppError("FORBIDDEN", "The Secret Santas have not been revealed yet");
  const mine = (await loadAssignments(eventId, event.drawVersion)).find((a) => a.recipientId === userId);
  const santa = mine ? await getMember(eventId, mine.giverId) : undefined;
  if (!mine || !santa) throw new AppError("NOT_FOUND", "You did not receive a gift in this exchange");
  const body: MyReveal = { santa: { displayName: santa.displayName, city: santa.profile.shareWithSanta.city ? santa.city : undefined } };
  return ok(body);
};
