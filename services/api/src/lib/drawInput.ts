// OWNER: Part B. Turns stored members into the matching package's input. Only READY people are included.
import type { DrawInput, Person } from "@santashift/matching";
import type { EventMeta, MemberItem } from "./models";

export function toPerson(m: MemberItem): Person {
  return {
    id: m.userId,
    spendMin: m.profile.spendMin ?? 0,
    spendMax: m.profile.spendMax ?? 0,
    surpriseMe: m.profile.surpriseMe,
    practical: m.profile.practical
      .filter((i) => i.name.trim() && i.priceMin <= i.priceMax)
      .map((i) => ({ priceMin: i.priceMin, priceMax: i.priceMax })),
    excludes: m.profile.excludes,
    nominates: m.profile.nominates,
  };
}

export function buildDrawInput(event: EventMeta, members: MemberItem[]) {
  const ready = members.filter((m) => m.status === "READY");
  const notReady = members.filter((m) => m.status === "ACCEPTED" || m.status === "PROFILE_INCOMPLETE");
  const input: DrawInput = {
    budget: { minBudget: event.minBudget, maxBudget: event.maxBudget },
    people: ready.map(toPerson),
  };
  return { input, readyCount: ready.length, notReadyCount: notReady.length };
}
