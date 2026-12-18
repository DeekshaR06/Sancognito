// OWNER: Part B. Publishes the draw once. Repeat requests return the existing version.
import { randomInt } from "node:crypto";
import { generateDraw, validateAssignment } from "@santashift/matching";
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { buildDrawInput } from "../../lib/drawInput";
import { AppError, ok } from "../../lib/errors";
import { assignSk, eventPk, META, pad } from "../../lib/keys";
import type { AssignmentItem, EventMeta, MemberItem } from "../../lib/models";
import { ConditionFailed, getStore, type Op } from "../../lib/store";
import type { Handler } from "../../lib/types";

const MESSAGES = {
  TOO_FEW: "At least 3 people with complete profiles are needed for a draw.",
  NO_VALID_MATCHING: "No complete valid draw is possible with the current event preferences.",
  SEARCH_LIMIT_REACHED: "The search ran out of time before finding a draw. Please try again.",
} as const;

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  if (event.status === "DRAWN" && event.drawVersion >= 1) return ok({ drawVersion: event.drawVersion });
  if (event.status !== "REGISTRATION_CLOSED") throw new AppError("INVALID_STATE", "Close registration before drawing");

  const store = getStore();
  const members = await store.query<MemberItem>(eventPk(eventId), "MEMBER#");
  const { input } = buildDrawInput(event, members);

  const result = generateDraw(input, randomInt, { maxNodes: 5000 });
  if (!result.ok) throw new AppError(result.reason, MESSAGES[result.reason]);
  const check = validateAssignment(input, result.assignments);
  if (!check.valid) throw new AppError("INTERNAL", "The draw failed validation and was not published");

  const version = 1;
  const now = new Date().toISOString();
  const updated: EventMeta = { ...event, status: "DRAWN", drawVersion: version, stateVersion: event.stateVersion + 1 };
  const ops: Op[] = [{ type: "put", item: updated, cond: { attr: "stateVersion", equals: event.stateVersion } }];
  for (const a of result.assignments) {
    const item: AssignmentItem = {
      pk: eventPk(eventId), sk: assignSk(version, a.giverId), giverId: a.giverId, recipientId: a.recipientId,
      drawVersion: version, giftStatus: "ASSIGNED", updatedAt: now,
      gsi1pk: `${eventPk(eventId)}#R#${a.recipientId}`, gsi1sk: `V#${pad(version)}`,
    };
    ops.push({ type: "put", item, cond: { notExists: true } });
  }
  try {
    await store.transact(ops);
  } catch (e) {
    if (e instanceof ConditionFailed) {
      const now2 = await store.get<EventMeta>(eventPk(eventId), META);
      if (now2?.status === "DRAWN") return ok({ drawVersion: now2.drawVersion });
      throw new AppError("INVALID_STATE", "The event changed; please reload");
    }
    throw e;
  }
  return ok({ drawVersion: version });
};
