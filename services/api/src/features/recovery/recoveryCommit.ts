// OWNER: Part B. Publishes a previewed recovery as a NEW version, atomically. Old versions are kept.
import { RecoveryCommitSchema } from "@santashift/contracts";
import { validateAssignment } from "@santashift/matching";
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { assignmentItem, loadAssignments } from "../../lib/assignments";
import { getNow } from "../../lib/clock";
import { buildDrawInput } from "../../lib/drawInput";
import { AppError, ok } from "../../lib/errors";
import { eventPk, newId, notifPk, previewSk } from "../../lib/keys";
import type { EventMeta, MemberItem, NotificationItem, PreviewItem } from "../../lib/models";
import { ConditionFailed, getStore, type Op } from "../../lib/store";
import type { Handler } from "../../lib/types";
import { parseBody } from "../../lib/validate";

const MSG = {
  NEW_ASSIGNMENT: "You now have an assignment. Open My assignment to see who you are gifting.",
  ASSIGNMENT_CHANGED: "Your recipient has changed because someone left the exchange. Open My assignment to see your new recipient.",
  COMMITMENT_AFFECTED: "Your recipient has changed, and you had already bought or shipped a gift for your previous recipient. Open My assignment and talk to the organizer about the gift you already bought.",
} as const;

export const handler: Handler = async ({ userId, params, body }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  const { previewId } = parseBody(RecoveryCommitSchema, body);
  if (event.status !== "RECOVERY_PENDING") throw new AppError("INVALID_STATE", "No recovery is pending");
  const stale = new AppError("STALE_PREVIEW", "This preview is out of date. Please generate a new one.");

  const store = getStore();
  const preview = previewId ? await store.get<PreviewItem>(eventPk(eventId), previewSk(previewId)) : undefined;
  const now = getNow();
  if (!preview || preview.baseStateVersion !== event.stateVersion || preview.expiresAtIso < now.toISOString()) throw stale;

  // Re-validate against the current READY people before publishing.
  const members = await store.query<MemberItem>(eventPk(eventId), "MEMBER#");
  const { input } = buildDrawInput(event, members);
  if (!validateAssignment(input, preview.assignments).valid) throw new AppError("INTERNAL", "The recovery failed validation and was not published");

  const oldItems = await loadAssignments(eventId, event.drawVersion);
  const oldByGiver = new Map(oldItems.map((a) => [a.giverId, a]));
  const version = event.drawVersion + 1;
  const iso = now.toISOString();
  const updated: EventMeta = { ...event, status: "DRAWN", drawVersion: version, stateVersion: event.stateVersion + 1 };
  const ops: Op[] = [{ type: "put", item: updated, cond: { attr: "stateVersion", equals: event.stateVersion } }];
  for (const a of preview.assignments) {
    ops.push({ type: "put", item: assignmentItem(eventId, version, a.giverId, a.recipientId, a.giftStatus, iso), cond: { notExists: true } });
    const old = oldByGiver.get(a.giverId);
    if (old && old.recipientId === a.recipientId) continue; // unchanged: no notice needed
    const lost = !!old && ["PURCHASED", "SHIPPED", "DELIVERED"].includes(old.giftStatus);
    const type = !old ? "NEW_ASSIGNMENT" : lost ? "COMMITMENT_AFFECTED" : "ASSIGNMENT_CHANGED";
    const id = newId();
    const n: NotificationItem = { pk: notifPk(eventId, a.giverId), sk: `${iso}#${id}`, id, type, message: MSG[type], createdAt: iso };
    ops.push({ type: "put", item: n });
  }
  ops.push({ type: "delete", pk: eventPk(eventId), sk: previewSk(previewId) });
  try {
    await store.transact(ops);
  } catch (e) {
    if (e instanceof ConditionFailed) throw stale;
    throw e;
  }
  return ok({ drawVersion: version });
};
