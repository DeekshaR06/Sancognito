import type { EventStatus, GiftStatus, ParticipantStatus } from "@santashift/contracts";

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const range = (a: number, b: number) => (a === b ? rupees(a) : `${rupees(a)} to ${rupees(b)}`);

/** Dates from the API are plain YYYY-MM-DD days in India, so format them without any time zone shift. */
export const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
export const todayIST = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const daysUntil = (iso: string) =>
  Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${todayIST()}T00:00:00Z`)) / 86_400_000);
export const inDays = (iso: string) => {
  const n = daysUntil(iso);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n > 1 ? `in ${n} days` : n === -1 ? "yesterday" : `${-n} days ago`;
};
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export type Tone = "berry" | "lamp" | "pine" | "frost";
export const EVENT_STATUS: Record<EventStatus, { label: string; tone: Tone }> = {
  REGISTRATION_OPEN: { label: "Registration open", tone: "pine" },
  REGISTRATION_CLOSED: { label: "Ready to draw", tone: "lamp" },
  DRAWN: { label: "Gifting time", tone: "pine" },
  RECOVERY_PENDING: { label: "Santa Rescue needed", tone: "berry" },
  COMPLETED: { label: "Revealed", tone: "lamp" },
  CANCELLED: { label: "Closed", tone: "frost" },
};
export const PERSON_STATUS: Record<ParticipantStatus, { label: string; tone: Tone }> = {
  INVITED: { label: "Invited", tone: "frost" },
  ACCEPTED: { label: "Joined, not started", tone: "lamp" },
  PROFILE_INCOMPLETE: { label: "Wishlist unfinished", tone: "lamp" },
  READY: { label: "Ready", tone: "pine" },
  DECLINED: { label: "Declined", tone: "frost" },
  WITHDRAWN: { label: "Left", tone: "frost" },
};
export const GIFT_LABEL: Record<GiftStatus, string> = {
  ASSIGNED: "Choosing a gift", PURCHASED: "Purchased", SHIPPED: "Shipped", DELIVERED: "Delivered",
};
export const MISSING_LABEL: Record<string, string> = {
  displayName: "Your name",
  spendRange: "A budget that fits the event",
  "questionnaire.happy": "What makes you happy",
  "questionnaire.wanted": "Something you have wanted",
  "questionnaire.appreciate": "Gifts you appreciate",
  wishlist: "Two gift ideas, or Surprise me",
};
export const DRAW_REASON = {
  TOO_FEW: "At least 3 people need a finished wishlist before a draw can happen.",
  NO_VALID_MATCHING:
    "No full draw is possible with everyone's current choices. It can help if people add more gift ideas in different price ranges, or turn on Surprise me.",
  SEARCH_LIMIT_REACHED: "We ran out of time while looking for a draw. This does not mean it is impossible. Please try again.",
} as const;
