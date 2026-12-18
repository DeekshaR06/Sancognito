// OWNER: Part B. Returns only the caller's own recipient and only what the recipient chose to share.
import type { MyAssignment } from "@santashift/contracts";
import { access, eventIdParam, getMember } from "../../lib/access";
import { AppError, ok } from "../../lib/errors";
import { assignSk, eventPk } from "../../lib/keys";
import type { AssignmentItem } from "../../lib/models";
import { toRecipientView } from "../../lib/recipientView";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const { event } = await access(eventId, userId);
  const me = await getMember(eventId, userId);
  if (!me || me.status === "WITHDRAWN") throw new AppError("NOT_FOUND", "You do not have an assignment");
  const store = getStore();
  const mine = event.drawVersion > 0
    ? await store.get<AssignmentItem>(eventPk(eventId), assignSk(event.drawVersion, userId)) : undefined;
  if (!mine) throw new AppError("NOT_FOUND", "You do not have an assignment");
  const recipient = await getMember(eventId, mine.recipientId);
  if (!recipient) throw new AppError("NOT_FOUND", "You do not have an assignment");
  const body: MyAssignment = {
    recipient: toRecipientView(recipient.displayName, recipient.profile),
    giftStatus: mine.giftStatus,
    drawVersion: mine.drawVersion,
  };
  return ok(body);
};
