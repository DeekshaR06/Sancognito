// OWNER: Part B. Returns names and status only. Never profile, budget, exclusions or nominations.
import type { Member } from "@santashift/contracts";
import { access, eventIdParam } from "../../lib/access";
import { ok } from "../../lib/errors";
import { eventPk } from "../../lib/keys";
import type { MemberItem } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const { isOrganizer } = await access(eventId, userId);
  const items = await getStore().query<MemberItem>(eventPk(eventId), "MEMBER#");
  const members: Member[] = items
    .filter((m) => isOrganizer || m.status !== "WITHDRAWN")
    .map((m) => ({ userId: m.userId, displayName: m.displayName, city: m.city, status: m.status, isOrganizer: m.isOrganizer }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  return ok({ members });
};
