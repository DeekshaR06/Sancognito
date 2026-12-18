// OWNER: Part B. Only the assigned giver, one step forward at a time.
import { GIFT_STATUS_ORDER, UpdateGiftStatusSchema } from "@santashift/contracts";
import { access, eventIdParam, getMember } from "../../lib/access";
import { bumpIfRecovery } from "../../lib/assignments";
import { AppError, ok } from "../../lib/errors";
import { assignSk, eventPk } from "../../lib/keys";
import type { AssignmentItem } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";
import { parseBody } from "../../lib/validate";

export const handler: Handler = async ({ userId, params, body }) => {
  const eventId = eventIdParam(params);
  const { event } = await access(eventId, userId);
  if (event.status !== "DRAWN" && event.status !== "RECOVERY_PENDING")
    throw new AppError("INVALID_STATE", "Gift status can only change while the exchange is running");
  const { giftStatus } = parseBody(UpdateGiftStatusSchema, body);
  const me = await getMember(eventId, userId);
  if (!me || me.status === "WITHDRAWN") throw new AppError("NOT_FOUND", "You do not have an assignment");
  const store = getStore();
  const mine = event.drawVersion > 0
    ? await store.get<AssignmentItem>(eventPk(eventId), assignSk(event.drawVersion, userId)) : undefined;
  if (!mine) throw new AppError("NOT_FOUND", "You do not have an assignment");
  const next = GIFT_STATUS_ORDER[GIFT_STATUS_ORDER.indexOf(mine.giftStatus) + 1];
  if (giftStatus !== next) throw new AppError("INVALID_STATE", "Gift status can only move one step forward");
  try {
    await store.transact([{
      type: "put", item: { ...mine, giftStatus, updatedAt: new Date().toISOString() },
      cond: { attr: "giftStatus", equals: mine.giftStatus },
    }, ...bumpIfRecovery(event)]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "Status changed; please reload");
    throw e;
  }
  return ok({ giftStatus });
};
