// OWNER: Part B
import { CreateEventSchema, emptyProfile } from "@santashift/contracts";
import { ok } from "../../lib/errors";
import { eventPk, memberSk, META, newId, pointerSk, userPk } from "../../lib/keys";
import type { EventMeta, MemberItem } from "../../lib/models";
import { getStore, type Op } from "../../lib/store";
import { parseBody } from "../../lib/validate";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, body }) => {
  const input = parseBody(CreateEventSchema, body);
  const eventId = newId();
  const now = new Date().toISOString();
  const meta: EventMeta = {
    pk: eventPk(eventId), sk: META, eventId, organizerId: userId, name: input.name,
    minBudget: input.minBudget, maxBudget: input.maxBudget, registrationClosesOn: input.registrationClosesOn,
    drawDate: input.drawDate, deliveryDeadline: input.deliveryDeadline, revealDate: input.revealDate,
    status: "REGISTRATION_OPEN", revealStatus: "HIDDEN", drawVersion: 0, stateVersion: 1, createdAt: now,
    mode: input.mode ?? "LONG_DISTANCE",
  };
  const ops: Op[] = [
    { type: "put", item: meta, cond: { notExists: true } },
    { type: "put", item: { pk: userPk(userId), sk: pointerSk(eventId), role: "organizer" } },
  ];
  if (input.organizerPlays) {
    const member: MemberItem = {
      pk: eventPk(eventId), sk: memberSk(userId), userId, displayName: "Organizer", status: "ACCEPTED",
      isOrganizer: true, profile: emptyProfile(""), joinedAt: now,
    };
    ops.push({ type: "put", item: member, cond: { notExists: true } });
  }
  await getStore().transact(ops);
  return ok({ eventId }, 201);
};
