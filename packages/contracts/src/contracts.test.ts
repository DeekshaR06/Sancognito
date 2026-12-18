import { describe, expect, it } from "vitest";
import { CreateEventSchema, emptyProfile, getMissingProfileFields } from "./index";

const budget = { minBudget: 300, maxBudget: 1000 };

describe("getMissingProfileFields", () => {
  it("lists everything for an empty profile", () => {
    expect(getMissingProfileFields(emptyProfile(), budget)).toEqual([
      "displayName", "spendRange", "questionnaire.happy", "questionnaire.wanted", "questionnaire.appreciate", "wishlist",
    ]);
  });
  it("is ready with Surprise me and a valid range", () => {
    const p = { ...emptyProfile("Asha"), spendMin: 400, spendMax: 700, surpriseMe: true,
      questionnaire: { happy: "books", wanted: "a lamp", appreciate: "handmade" } };
    expect(getMissingProfileFields(p, budget)).toEqual([]);
  });
  it("rejects a range outside the event range", () => {
    const p = { ...emptyProfile("Asha"), spendMin: 1200, spendMax: 1500, surpriseMe: true,
      questionnaire: { happy: "a", wanted: "b", appreciate: "c" } };
    expect(getMissingProfileFields(p, budget)).toEqual(["spendRange"]);
  });
});

describe("CreateEventSchema", () => {
  const ok = { name: "Office", minBudget: 300, maxBudget: 1000, registrationClosesOn: "2026-12-20",
    drawDate: "2026-12-21", deliveryDeadline: "2026-12-24", revealDate: "2026-12-25", organizerPlays: true };
  it("accepts valid input", () => expect(CreateEventSchema.safeParse(ok).success).toBe(true));
  it("rejects min > max", () => expect(CreateEventSchema.safeParse({ ...ok, minBudget: 2000 }).success).toBe(false));
  it("rejects dates out of order", () => expect(CreateEventSchema.safeParse({ ...ok, revealDate: "2026-12-01" }).success).toBe(false));
});
