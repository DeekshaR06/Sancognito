// OWNER: Part B. "Delete my data": the person leaves (starting recovery if needed) and their personal data is erased.
import { emptyProfile } from "@santashift/contracts";
import { access, eventIdParam, getMember } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import { eventPk, notifPk, pointerSk, userPk } from "../../lib/keys";
import type { InviteItem, MemberItem } from "../../lib/models";
import { getStore, type Op } from "../../lib/store";
import type { Handler } from "../../lib/types";
import { withdrawMember } from "../../lib/withdrawal";

const ACTIVE = ["ACCEPTED", "PROFILE_INCOMPLETE", "READY"];

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const { event } = await access(eventId, userId);
  if (userId === event.organizerId) throw new AppError("INVALID_STATE", "The organizer should delete the event instead");
  const member = await getMember(eventId, userId);
  if (!member) throw new AppError("NOT_FOUND", "You are not a participant in this event");
  const ended = event.status === "COMPLETED" || event.status === "CANCELLED";
  if (!ended && ACTIVE.includes(member.status)) await withdrawMember(event, member);

  const store = getStore();
  const current = (await getMember(eventId, userId)) ?? member;
  const scrubbed: MemberItem = {
    ...current, status: "WITHDRAWN", displayName: "Deleted participant", city: undefined,
    profile: emptyProfile("Deleted participant"),
  };
  const ops: Op[] = [{ type: "put", item: scrubbed }];
  for (const inv of await store.query<InviteItem>(eventPk(eventId), "INVITE#")) {
    if (inv.memberUserId === userId) ops.push({ type: "put", item: { ...inv, label: "Deleted participant" } });
  }
  for (const n of await store.query(notifPk(eventId, userId))) ops.push({ type: "delete", pk: n.pk, sk: n.sk });
  ops.push({ type: "delete", pk: userPk(userId), sk: pointerSk(eventId) });
  await store.transact(ops);
  return ok({ ok: true });
};
