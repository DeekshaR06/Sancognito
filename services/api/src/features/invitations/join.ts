// OWNER: Part B. The invite code is a way in, not authorization: the caller is still the JWT user.
import { emptyProfile, JoinSchema } from "@santashift/contracts";
import { eventIdParam } from "../../lib/access";
import { bumpIfRecovery } from "../../lib/assignments";
import { AppError, ok } from "../../lib/errors";
import { codeSk, eventPk, hashCode, inviteSk, memberSk, META, pointerSk, userPk } from "../../lib/keys";
import type { EventMeta, InviteItem, MemberItem } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";
import { parseBody } from "../../lib/validate";

export const handler: Handler = async ({ userId, params, body }) => {
  const eventId = eventIdParam(params);
  const input = parseBody(JoinSchema, body);
  const store = getStore();
  const bad = new AppError("INVALID_INVITE", "This invitation link is not valid");

  const event = await store.get<EventMeta>(eventPk(eventId), META);
  const hash = hashCode(input.inviteCode);
  const codeItem = event ? await store.get(eventPk(eventId), codeSk(hash)) : undefined;
  const inviteId = codeItem?.inviteId;
  if (!event || typeof inviteId !== "string") throw bad;
  const invite = await store.get<InviteItem>(eventPk(eventId), inviteSk(inviteId));
  if (!invite || invite.status !== "INVITED" || invite.codeHash !== hash) throw bad;

  if (event.status !== "REGISTRATION_OPEN" && event.status !== "RECOVERY_PENDING")
    throw new AppError("INVALID_STATE", "Registration is closed");
  const members = await store.query<MemberItem>(eventPk(eventId), "MEMBER#");
  if (members.filter((m) => m.status !== "WITHDRAWN").length >= 40)
    throw new AppError("VALIDATION", "This event is full (40 people)");

  const isOrganizer = event.organizerId === userId;
  const member: MemberItem = {
    pk: eventPk(eventId), sk: memberSk(userId), userId, displayName: input.displayName, city: input.city,
    status: "ACCEPTED", isOrganizer, profile: { ...emptyProfile(input.displayName), city: input.city },
    joinedAt: new Date().toISOString(),
  };
  try {
    await store.transact([
      { type: "put", item: { ...invite, status: "ACCEPTED", memberUserId: userId }, cond: { attr: "status", equals: "INVITED" } },
      { type: "put", item: member, cond: { notExists: true } },
      { type: "put", item: { pk: userPk(userId), sk: pointerSk(eventId), role: isOrganizer ? "organizer" : "member" } },
      { type: "delete", pk: eventPk(eventId), sk: codeSk(hash) },
      ...bumpIfRecovery(event),
    ]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "You already joined, or this link was just used");
    throw e;
  }
  return ok({ status: "ACCEPTED" });
};
