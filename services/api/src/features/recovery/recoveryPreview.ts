// OWNER: Part B. Computes a new valid draw and stores it server-side. The organizer sees counts only.
import { randomInt } from "node:crypto";
import { previewRecovery, type Previous } from "@santashift/matching";
import type { RecoveryPreview } from "@santashift/contracts";
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { loadAssignments } from "../../lib/assignments";
import { getNow } from "../../lib/clock";
import { buildDrawInput } from "../../lib/drawInput";
import { AppError, ok } from "../../lib/errors";
import { eventPk, newId, previewSk } from "../../lib/keys";
import type { MemberItem, PreviewItem } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

const PREVIEW_MINUTES = 30;

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  if (event.status !== "RECOVERY_PENDING") throw new AppError("INVALID_STATE", "No recovery is pending");
  const store = getStore();
  const members = await store.query<MemberItem>(eventPk(eventId), "MEMBER#");
  const { input } = buildDrawInput(event, members);
  const old = await loadAssignments(eventId, event.drawVersion);
  const previous: Previous[] = old.map((a) => ({ giverId: a.giverId, recipientId: a.recipientId, giftStatus: a.giftStatus }));

  const now = getNow();
  const result = previewRecovery({ ...input, previous }, randomInt, { maxNodes: 5000 });
  if (!result.ok) {
    const none: RecoveryPreview = { previewId: "", feasible: false, reason: result.reason, preserved: 0, changed: 0,
      purchasedAffected: 0, shippedAffected: 0, expiresAt: now.toISOString() };
    return ok(none);
  }
  const previewId = newId();
  const expires = new Date(now.getTime() + PREVIEW_MINUTES * 60_000);
  const item: PreviewItem = {
    pk: eventPk(eventId), sk: previewSk(previewId), previewId, baseStateVersion: event.stateVersion,
    assignments: result.assignments, expiresAtIso: expires.toISOString(), expiresAt: Math.floor(expires.getTime() / 1000),
  };
  await store.transact([{ type: "put", item }]);
  const preview: RecoveryPreview = {
    previewId, feasible: true, preserved: result.preserved, changed: result.changed,
    purchasedAffected: result.purchasedAffected, shippedAffected: result.shippedAffected, expiresAt: item.expiresAtIso,
  };
  return ok(preview);
};
