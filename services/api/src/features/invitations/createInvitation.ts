// OWNER: Part B
import { CreateInvitationSchema } from "@santashift/contracts";
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import { codeSk, eventPk, hashCode, inviteSk, newId, newInviteCode } from "../../lib/keys";
import type { InviteItem } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";
import { parseBody } from "../../lib/validate";

export const handler: Handler = async ({ userId, params, body }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  if (event.status !== "REGISTRATION_OPEN" && event.status !== "RECOVERY_PENDING")
    throw new AppError("INVALID_STATE", "Registration is closed");
  const { label } = parseBody(CreateInvitationSchema, body);
  const store = getStore();
  const existing = await store.query(eventPk(eventId), "INVITE#");
  if (existing.length >= 60) throw new AppError("VALIDATION", "Too many invitations for one event");
  const inviteId = newId();
  const code = newInviteCode();
  const codeHash = hashCode(code);
  const invite: InviteItem = {
    pk: eventPk(eventId), sk: inviteSk(inviteId), inviteId, label, status: "INVITED", codeHash,
    createdAt: new Date().toISOString(),
  };
  await store.transact([
    { type: "put", item: invite, cond: { notExists: true } },
    { type: "put", item: { pk: eventPk(eventId), sk: codeSk(codeHash), inviteId } },
  ]);
  return ok({ inviteId, inviteCode: code }, 201);
};
