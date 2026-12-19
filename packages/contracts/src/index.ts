// Shared contracts for SantaShift. OWNER: Part B. Change only through Part B.
// Money is whole rupees. Dates are YYYY-MM-DD (Asia/Kolkata). userId is the Cognito sub.
import { z } from "zod";

const money = z.number().int().min(0).max(10_000_000);
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const ExchangeModeSchema = z.enum(["NEARBY", "LONG_DISTANCE"]);
export type ExchangeMode = z.infer<typeof ExchangeModeSchema>;

export const EventStatusSchema = z.enum([
  "REGISTRATION_OPEN", "REGISTRATION_CLOSED", "DRAWN", "RECOVERY_PENDING", "COMPLETED", "CANCELLED",
]);
export type EventStatus = z.infer<typeof EventStatusSchema>;

export const GiftStatusSchema = z.enum(["ASSIGNED", "PURCHASED", "SHIPPED", "DELIVERED"]);
export type GiftStatus = z.infer<typeof GiftStatusSchema>;
export const GIFT_STATUS_ORDER: GiftStatus[] = ["ASSIGNED", "PURCHASED", "SHIPPED", "DELIVERED"];

export const RevealStatusSchema = z.enum(["HIDDEN", "REVEALED"]);
export type RevealStatus = z.infer<typeof RevealStatusSchema>;

export const ParticipantStatusSchema = z.enum([
  "INVITED", "ACCEPTED", "PROFILE_INCOMPLETE", "READY", "DECLINED", "WITHDRAWN",
]);
export type ParticipantStatus = z.infer<typeof ParticipantStatusSchema>;

export const ErrorCodeSchema = z.enum([
  "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "VALIDATION", "INVALID_STATE", "TOO_FEW",
  "NO_VALID_MATCHING", "SEARCH_LIMIT_REACHED", "STALE_PREVIEW", "INVALID_INVITE",
  "NOT_IMPLEMENTED", "INTERNAL",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
export const ApiErrorSchema = z.object({ error: z.object({ code: ErrorCodeSchema, message: z.string() }) });
export type ApiError = z.infer<typeof ApiErrorSchema>;

// ---- Events ----
export const CreateEventSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    minBudget: money,
    maxBudget: money,
    registrationClosesOn: dateStr,
    drawDate: dateStr,
    deliveryDeadline: dateStr,
    revealDate: dateStr,
    organizerPlays: z.boolean(),
    mode: ExchangeModeSchema.optional(),
  })
  .refine((e) => e.minBudget <= e.maxBudget, { message: "minBudget must be <= maxBudget", path: ["maxBudget"] })
  .refine(
    (e) => e.registrationClosesOn <= e.drawDate && e.drawDate <= e.deliveryDeadline && e.deliveryDeadline <= e.revealDate,
    { message: "Dates must be in order: registration, draw, delivery, reveal", path: ["revealDate"] },
  );
export type CreateEvent = z.infer<typeof CreateEventSchema>;

export const EventSchema = z.object({
  eventId: z.string(),
  name: z.string(),
  currency: z.literal("INR"),
  minBudget: money,
  maxBudget: money,
  registrationClosesOn: dateStr,
  drawDate: dateStr,
  deliveryDeadline: dateStr,
  revealDate: dateStr,
  status: EventStatusSchema,
  revealStatus: RevealStatusSchema,
  revealedAt: z.string().optional(),
  drawVersion: z.number().int().min(0),
  isOrganizer: z.boolean(),
  mode: ExchangeModeSchema.optional(),
});
export type Event = z.infer<typeof EventSchema>;

// ---- Invitations ----
export const CreateInvitationSchema = z.object({ label: z.string().trim().min(1).max(60) });
export const InvitationSchema = z.object({
  inviteId: z.string(),
  label: z.string(),
  status: ParticipantStatusSchema,
});
export type Invitation = z.infer<typeof InvitationSchema>;
export const JoinSchema = z.object({
  inviteCode: z.string().min(8).max(64),
  displayName: z.string().trim().min(1).max(50),
  city: z.string().trim().max(60).optional(),
});
export const DeclineSchema = z.object({ inviteCode: z.string().min(8).max(64) });

// ---- Profile ----
export const PracticalItemSchema = z.object({
  name: z.string().trim().max(80),
  priceMin: money,
  priceMax: money,
});
export type PracticalItem = z.infer<typeof PracticalItemSchema>;

export const ProfileSchema = z.object({
  displayName: z.string().trim().max(50),
  city: z.string().trim().max(60).optional(),
  spendMin: money.nullable(),
  spendMax: money.nullable(),
  questionnaire: z.object({
    happy: z.string().max(500),
    wanted: z.string().max(500),
    appreciate: z.string().max(500),
    avoid: z.string().max(500).optional(),
  }),
  practical: z.array(PracticalItemSchema).max(20),
  dream: z.array(z.string().trim().max(120)).max(20),
  surpriseMe: z.boolean(),
  excludes: z.array(z.string()).max(40),
  nominates: z.array(z.string()).max(40),
  shareWithSanta: z.object({ city: z.boolean(), questionnaire: z.boolean(), dream: z.boolean() }),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const ProfileViewSchema = z.object({
  profile: ProfileSchema,
  status: ParticipantStatusSchema,
  missing: z.array(z.string()),
});
export type ProfileView = z.infer<typeof ProfileViewSchema>;

export function emptyProfile(displayName = ""): Profile {
  return {
    displayName,
    spendMin: null,
    spendMax: null,
    questionnaire: { happy: "", wanted: "", appreciate: "" },
    practical: [],
    dream: [],
    surpriseMe: false,
    excludes: [],
    nominates: [],
    shareWithSanta: { city: true, questionnaire: true, dream: true },
  };
}

/** Names of mandatory parts still missing. Empty array means READY. Used by backend AND frontend. */
export function getMissingProfileFields(p: Profile, budget: { minBudget: number; maxBudget: number }): string[] {
  const missing: string[] = [];
  if (!p.displayName.trim()) missing.push("displayName");
  const okRange =
    p.spendMin !== null && p.spendMax !== null && p.spendMin <= p.spendMax &&
    Math.max(p.spendMin, budget.minBudget) <= Math.min(p.spendMax, budget.maxBudget);
  if (!okRange) missing.push("spendRange");
  if (!p.questionnaire.happy.trim()) missing.push("questionnaire.happy");
  if (!p.questionnaire.wanted.trim()) missing.push("questionnaire.wanted");
  if (!p.questionnaire.appreciate.trim()) missing.push("questionnaire.appreciate");
  const goodItems = p.practical.filter((i) => i.name.trim() && i.priceMin <= i.priceMax).length;
  if (!p.surpriseMe && goodItems < 2) missing.push("wishlist");
  return missing;
}

// ---- Members, assignments, organizer ----
export const MemberSchema = z.object({
  userId: z.string(),
  displayName: z.string(),
  city: z.string().optional(),
  status: ParticipantStatusSchema,
  isOrganizer: z.boolean(),
});
export type Member = z.infer<typeof MemberSchema>;

export const RecipientViewSchema = z.object({
  displayName: z.string(),
  city: z.string().optional(),
  questionnaire: ProfileSchema.shape.questionnaire.optional(),
  practical: z.array(PracticalItemSchema),
  dream: z.array(z.string()).optional(),
  surpriseMe: z.boolean(),
});
export type RecipientView = z.infer<typeof RecipientViewSchema>;

export const MyAssignmentSchema = z.object({
  recipient: RecipientViewSchema,
  giftStatus: GiftStatusSchema,
  drawVersion: z.number().int(),
});
export type MyAssignment = z.infer<typeof MyAssignmentSchema>;
export const UpdateGiftStatusSchema = z.object({ giftStatus: GiftStatusSchema });

export const SummarySchema = z.object({
  invited: z.number().int(), accepted: z.number().int(), profileIncomplete: z.number().int(),
  ready: z.number().int(), declined: z.number().int(), withdrawn: z.number().int(),
  status: EventStatusSchema,
  drawVersion: z.number().int(),
  gifts: z.object({ assigned: z.number().int(), purchased: z.number().int(), shipped: z.number().int(), delivered: z.number().int() }),
});
export type Summary = z.infer<typeof SummarySchema>;

export const DrawPreviewSchema = z.object({
  feasible: z.boolean(),
  reason: z.enum(["TOO_FEW", "NO_VALID_MATCHING", "SEARCH_LIMIT_REACHED"]).optional(),
  readyCount: z.number().int(),
  notReadyCount: z.number().int(),
});
export type DrawPreview = z.infer<typeof DrawPreviewSchema>;

export const RecoveryPreviewSchema = z.object({
  previewId: z.string(),
  feasible: z.boolean(),
  reason: z.enum(["TOO_FEW", "NO_VALID_MATCHING", "SEARCH_LIMIT_REACHED"]).optional(),
  preserved: z.number().int(),
  changed: z.number().int(),
  purchasedAffected: z.number().int(),
  shippedAffected: z.number().int(),
  expiresAt: z.string(),
});
export type RecoveryPreview = z.infer<typeof RecoveryPreviewSchema>;
export const RecoveryCommitSchema = z.object({ previewId: z.string() });

export const MyRevealSchema = z.object({ santa: z.object({ displayName: z.string(), city: z.string().optional() }) });
export type MyReveal = z.infer<typeof MyRevealSchema>;

export const NotificationSchema = z.object({ id: z.string(), type: z.string(), message: z.string(), createdAt: z.string() });
export type Notification = z.infer<typeof NotificationSchema>;
