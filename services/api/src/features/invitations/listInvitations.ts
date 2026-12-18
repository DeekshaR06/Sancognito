// OWNER: Part B. Organizer sees label and readiness only, never codes or private data.
import type { Invitation } from "@santashift/contracts";
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { ok } from "../../lib/errors";
import { eventPk, memberSk } from "../../lib/keys";
import type { InviteItem, MemberItem } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  await requireOrganizer(eventId, userId);
  const store = getStore();
  const invites = await store.query<InviteItem>(eventPk(eventId), "INVITE#");
  const invitations: Invitation[] = [];
  for (const i of invites) {
    let status = i.status;
    if (i.memberUserId) {
      const m = await store.get<MemberItem>(eventPk(eventId), memberSk(i.memberUserId));
      if (m) status = m.status;
    }
    invitations.push({ inviteId: i.inviteId, label: i.label, status });
  }
  return ok({ invitations });
};
