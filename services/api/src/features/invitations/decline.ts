// OWNER: Part B
import { DeclineSchema } from "@santashift/contracts";
import { eventIdParam } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import { codeSk, eventPk, hashCode, inviteSk } from "../../lib/keys";
import type { InviteItem } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";
import { parseBody } from "../../lib/validate";

export const handler: Handler = async ({ params, body }) => {
  const eventId = eventIdParam(params);
  const { inviteCode } = parseBody(DeclineSchema, body);
  const store = getStore();
  const hash = hashCode(inviteCode);
  const codeItem = await store.get(eventPk(eventId), codeSk(hash));
  const inviteId = codeItem?.inviteId;
  const bad = new AppError("INVALID_INVITE", "This invitation link is not valid");
  if (typeof inviteId !== "string") throw bad;
  const invite = await store.get<InviteItem>(eventPk(eventId), inviteSk(inviteId));
  if (!invite || invite.status !== "INVITED") throw bad;
  try {
    await store.transact([
      { type: "put", item: { ...invite, status: "DECLINED" }, cond: { attr: "status", equals: "INVITED" } },
      { type: "delete", pk: eventPk(eventId), sk: codeSk(hash) },
    ]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw bad;
    throw e;
  }
  return ok({ status: "DECLINED" });
};
