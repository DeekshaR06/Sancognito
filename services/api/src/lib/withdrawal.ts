// OWNER: Part B. Shared by "withdraw" (self) and "remove" (organizer): same rules for both.
import type { EventStatus } from "@santashift/contracts";
import { AppError } from "./errors";
import { loadAssignments } from "./assignments";
import type { EventMeta, MemberItem } from "./models";
import { ConditionFailed, getStore, type Op } from "./store";

const ACTIVE = ["ACCEPTED", "PROFILE_INCOMPLETE", "READY"];

export async function withdrawMember(event: EventMeta, target: MemberItem): Promise<EventStatus> {
  if (event.status === "COMPLETED" || event.status === "CANCELLED")
    throw new AppError("INVALID_STATE", "This exchange has ended");
  if (target.userId === event.organizerId && event.drawVersion > 0)
    throw new AppError("INVALID_STATE", "The organizer cannot leave after the draw. Close the exchange instead.");
  if (!ACTIVE.includes(target.status)) throw new AppError("INVALID_STATE", "This person is not an active participant");

  const ops: Op[] = [{ type: "put", item: { ...target, status: "WITHDRAWN" }, cond: { attr: "status", equals: target.status } }];
  let status: EventStatus = event.status;
  if (event.drawVersion > 0 && (event.status === "DRAWN" || event.status === "RECOVERY_PENDING")) {
    const involved = (await loadAssignments(event.eventId, event.drawVersion))
      .some((a) => a.giverId === target.userId || a.recipientId === target.userId);
    if (involved) status = "RECOVERY_PENDING";
    if (involved || event.status === "RECOVERY_PENDING") {
      // keep the old draw; invalidate any earlier preview
      ops.push({ type: "put", item: { ...event, status, stateVersion: event.stateVersion + 1 }, cond: { attr: "stateVersion", equals: event.stateVersion } });
    }
  }
  try {
    await getStore().transact(ops);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "The event changed; please reload");
    throw e;
  }
  return status;
}
