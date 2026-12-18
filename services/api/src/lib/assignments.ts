// OWNER: Part B. Helpers for versioned assignments and for invalidating recovery previews.
import type { GiftStatus } from "@santashift/contracts";
import { assignPrefix, assignSk, eventPk, pad } from "./keys";
import type { AssignmentItem, EventMeta } from "./models";
import { getStore, type Op } from "./store";

export const loadAssignments = (eventId: string, version: number) =>
  getStore().query<AssignmentItem>(eventPk(eventId), assignPrefix(version));

export function assignmentItem(eventId: string, version: number, giverId: string, recipientId: string, giftStatus: GiftStatus, now: string): AssignmentItem {
  return {
    pk: eventPk(eventId), sk: assignSk(version, giverId), giverId, recipientId, drawVersion: version, giftStatus,
    updatedAt: now, gsi1pk: `${eventPk(eventId)}#R#${recipientId}`, gsi1sk: `V#${pad(version)}`,
  };
}

/** While a recovery is pending, anything that could change the result bumps stateVersion,
 *  so a preview made earlier can no longer be confirmed. */
export function bumpIfRecovery(event: EventMeta): Op[] {
  if (event.status !== "RECOVERY_PENDING") return [];
  return [{ type: "put", item: { ...event, stateVersion: event.stateVersion + 1 }, cond: { attr: "stateVersion", equals: event.stateVersion } }];
}
