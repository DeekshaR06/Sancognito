// OWNER: Part B. Authorization helpers. Identity always comes from the JWT (ctx.userId).
import type { Event } from "@santashift/contracts";
import { AppError } from "./errors";
import { eventPk, META, memberSk, pointerSk, userPk } from "./keys";
import type { EventMeta, MemberItem, PointerItem } from "./models";
import { getStore } from "./store";

export function toEvent(m: EventMeta, userId: string): Event {
  return {
    eventId: m.eventId, name: m.name, currency: "INR", minBudget: m.minBudget, maxBudget: m.maxBudget,
    registrationClosesOn: m.registrationClosesOn, drawDate: m.drawDate, deliveryDeadline: m.deliveryDeadline,
    revealDate: m.revealDate, status: m.status, revealStatus: m.revealStatus, revealedAt: m.revealedAt,
    drawVersion: m.drawVersion, isOrganizer: m.organizerId === userId,
    mode: m.mode ?? "LONG_DISTANCE",
  };
}

/** The caller must be linked to the event (organizer or member). Others get NOT_FOUND so event ids do not leak. */
export async function access(eventId: string, userId: string) {
  const store = getStore();
  const pointer = await store.get<PointerItem>(userPk(userId), pointerSk(eventId));
  const event = pointer ? await store.get<EventMeta>(eventPk(eventId), META) : undefined;
  if (!pointer || !event) throw new AppError("NOT_FOUND", "Event not found");
  return { event, isOrganizer: event.organizerId === userId };
}

export async function requireOrganizer(eventId: string, userId: string) {
  const a = await access(eventId, userId);
  if (!a.isOrganizer) throw new AppError("FORBIDDEN", "Only the organizer can do this");
  return a.event;
}

export async function getMember(eventId: string, userId: string) {
  return getStore().get<MemberItem>(eventPk(eventId), memberSk(userId));
}

export function eventIdParam(params: Record<string, string>) {
  const id = params.eventId;
  if (!id) throw new AppError("VALIDATION", "Missing event id");
  return id;
}
