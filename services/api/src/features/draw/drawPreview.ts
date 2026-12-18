// OWNER: Part B. Aggregate feasibility only: no names, budgets or reasons tied to a person.
import { checkFeasibility } from "@santashift/matching";
import type { DrawPreview } from "@santashift/contracts";
import { eventIdParam, requireOrganizer } from "../../lib/access";
import { buildDrawInput } from "../../lib/drawInput";
import { AppError, ok } from "../../lib/errors";
import { eventPk } from "../../lib/keys";
import type { MemberItem } from "../../lib/models";
import { getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";

export const handler: Handler = async ({ userId, params }) => {
  const eventId = eventIdParam(params);
  const event = await requireOrganizer(eventId, userId);
  if (event.status !== "REGISTRATION_OPEN" && event.status !== "REGISTRATION_CLOSED")
    throw new AppError("INVALID_STATE", "A draw preview is only possible before the draw");
  const members = await getStore().query<MemberItem>(eventPk(eventId), "MEMBER#");
  const { input, readyCount, notReadyCount } = buildDrawInput(event, members);
  const f = checkFeasibility(input, { maxNodes: 5000 });
  const preview: DrawPreview = { feasible: f.feasible, reason: f.reason, readyCount, notReadyCount };
  return ok(preview);
};
