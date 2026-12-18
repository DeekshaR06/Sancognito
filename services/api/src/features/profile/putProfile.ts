// OWNER: Part B. Saves the caller's own profile; the backend decides READY or PROFILE_INCOMPLETE.
import { getMissingProfileFields, ProfileSchema, type ProfileView } from "@santashift/contracts";
import { access, eventIdParam, getMember } from "../../lib/access";
import { bumpIfRecovery } from "../../lib/assignments";
import { AppError, ok } from "../../lib/errors";
import { eventPk } from "../../lib/keys";
import type { MemberItem } from "../../lib/models";
import { ConditionFailed, getStore } from "../../lib/store";
import type { Handler } from "../../lib/types";
import { parseBody } from "../../lib/validate";

const EDITABLE = ["ACCEPTED", "PROFILE_INCOMPLETE", "READY"];

export const handler: Handler = async ({ userId, params, body }) => {
  const eventId = eventIdParam(params);
  const { event } = await access(eventId, userId);
  if (event.status !== "REGISTRATION_OPEN" && event.status !== "RECOVERY_PENDING")
    throw new AppError("INVALID_STATE", "Profiles can no longer be changed");
  const member = await getMember(eventId, userId);
  if (!member) throw new AppError("NOT_FOUND", "You are not a participant in this event");
  if (!EDITABLE.includes(member.status)) throw new AppError("INVALID_STATE", "You are no longer in this exchange");

  const profile = parseBody(ProfileSchema, body);
  const store = getStore();
  const members = await store.query<MemberItem>(eventPk(eventId), "MEMBER#");
  const valid = new Set(members.filter((m) => EDITABLE.includes(m.status) && m.userId !== userId).map((m) => m.userId));
  for (const list of [profile.excludes, profile.nominates]) {
    if (new Set(list).size !== list.length) throw new AppError("VALIDATION", "Duplicate people in a list");
    if (list.some((id) => !valid.has(id))) throw new AppError("VALIDATION", "Choose people from this event only");
  }

  const missing = getMissingProfileFields(profile, { minBudget: event.minBudget, maxBudget: event.maxBudget });
  const status = missing.length === 0 ? "READY" : "PROFILE_INCOMPLETE";
  const updated: MemberItem = {
    ...member, profile, status, city: profile.city,
    displayName: profile.displayName.trim() || member.displayName,
  };
  try {
    await store.transact([{ type: "put", item: updated, cond: { attr: "status", equals: member.status } }, ...bumpIfRecovery(event)]);
  } catch (e) {
    if (e instanceof ConditionFailed) throw new AppError("INVALID_STATE", "Your status changed; please reload");
    throw e;
  }
  const view: ProfileView = { profile, status, missing };
  return ok(view);
};
