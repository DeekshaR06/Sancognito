// OWNER: Part B. One-time, irreversible reveal. The backend enforces owner, state and date.
import { eventIdParam, requireOrganizer, toEvent } from "../../lib/access";
import { getNow, todayIST } from "../../lib/clock";
import { AppError, ok } from "../../lib/errors";
import { applyRetention } from "../../lib/retention";
import type { EventMeta } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const event = await requireOrganizer(eventIdParam(params), userId);
  if (event.revealStatus === "REVEALED") throw new AppError("INVALID_STATE", "The Secret Santas were already revealed");
  if (event.status === "RECOVERY_PENDING") throw new AppError("INVALID_STATE", "Finish or cancel the pending recovery first");
  if (event.status !== "DRAWN") throw new AppError("INVALID_STATE", "There is no published draw to reveal");
  if (todayIST() < event.revealDate) throw new AppError("INVALID_STATE", "The reveal date has not arrived yet");
  const updated: EventMeta = {
    ...event, revealStatus: "REVEALED", revealedAt: getNow().toISOString(), status: "COMPLETED", stateVersion: event.stateVersion + 1,
  };
  try {
    await getStore().transact([{ type: "put", item: updated, cond: { attr: "stateVersion", equals: event.stateVersion } }]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "The reveal was just triggered or the event changed");
    throw e;
  }
  // Start the 30-day retention clock for private data. Best effort: the reveal itself has already succeeded.
  try { await applyRetention(updated.eventId, getNow().getTime()); } catch { console.error("Retention setup failed"); }
  return ok(toEvent(updated, userId));
};
