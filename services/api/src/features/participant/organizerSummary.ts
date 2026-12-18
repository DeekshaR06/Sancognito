// OWNER: Part B. Counts only. Never names, ranges, or who gives to whom.
import type { Summary } from "@santashift/contracts";
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { ok } from "../../lib/errors";
import { assignPrefix, eventPk } from "../../lib/keys";
import type { AssignmentItem, InviteItem, MemberItem } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  const store = getStore();
  const members = await store.query<MemberItem>(eventPk(eventId), "MEMBER#");
  const invites = await store.query<InviteItem>(eventPk(eventId), "INVITE#");
  const count = (s: string) => members.filter((m) => m.status === s).length;
  const gifts = { assigned: 0, purchased: 0, shipped: 0, delivered: 0 };
  if (event.drawVersion > 0) {
    const items = await store.query<AssignmentItem>(eventPk(eventId), assignPrefix(event.drawVersion));
    for (const a of items) gifts[a.giftStatus.toLowerCase() as keyof typeof gifts]++;
  }
  const summary: Summary = {
    invited: invites.filter((i) => i.status === "INVITED").length,
    accepted: count("ACCEPTED"), profileIncomplete: count("PROFILE_INCOMPLETE"), ready: count("READY"),
    declined: invites.filter((i) => i.status === "DECLINED").length, withdrawn: count("WITHDRAWN"),
    status: event.status, drawVersion: event.drawVersion, gifts,
  };
  return ok(summary);
};
