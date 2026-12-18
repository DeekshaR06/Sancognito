// OWNER: Part B. Replaces the code: the old link stops working.
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import { codeSk, eventPk, hashCode, inviteSk, newInviteCode } from "../../lib/keys";
import type { InviteItem } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  if (event.status !== "REGISTRATION_OPEN" && event.status !== "RECOVERY_PENDING")
    throw new AppError("INVALID_STATE", "Registration is closed");
  const inviteId = params.inviteId;
  if (!inviteId) throw new AppError("VALIDATION", "Missing invite id");
  const store = getStore();
  const invite = await store.get<InviteItem>(eventPk(eventId), inviteSk(inviteId));
  if (!invite) throw new AppError("NOT_FOUND", "Invitation not found");
  if (invite.status !== "INVITED") throw new AppError("INVALID_STATE", "This invitation was already used");
  const code = newInviteCode();
  const codeHash = hashCode(code);
  try {
    await store.transact([
      { type: "put", item: { ...invite, codeHash }, cond: { attr: "codeHash", equals: invite.codeHash } },
      { type: "delete", pk: eventPk(eventId), sk: codeSk(invite.codeHash) },
      { type: "put", item: { pk: eventPk(eventId), sk: codeSk(codeHash), inviteId } },
    ]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "Please try again");
    throw e;
  }
  return ok({ inviteCode: code });
};
