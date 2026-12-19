import type { Event, ExchangeMode } from "@santashift/contracts";
import { useSyncExternalStore } from "react";

const CHANGE_EVENT = "santashift:mode-change";
const key = (eventId: string) => `santashift.mode.${eventId}`;

export function getLocalMode(eventId: string): ExchangeMode | null {
  try {
    const v = localStorage.getItem(key(eventId));
    return v === "NEARBY" || v === "LONG_DISTANCE" ? v : null;
  } catch {
    return null;
  }
}

export function setLocalMode(eventId: string, mode: ExchangeMode) {
  try {
    localStorage.setItem(key(eventId), mode);
  } catch {
    // private mode or storage disabled
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { eventId, mode } }));
}

function subscribe(cb: () => void) {
  window.addEventListener(CHANGE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHANGE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Resolves the event's mode from the API when available, otherwise from local preference. */
export function useExchangeMode(event: Pick<Event, "eventId" | "mode">): ExchangeMode {
  const local = useSyncExternalStore(
    subscribe,
    () => getLocalMode(event.eventId),
    () => null,
  );
  return event.mode ?? local ?? "LONG_DISTANCE";
}

export const MODE_INFO: Record<ExchangeMode, { short: string; badge: string; title: string; description: string }> = {
  NEARBY: {
    short: "In person",
    badge: "In person",
    title: "Friends nearby",
    description: "Meet up to swap gifts. No shipping or delivery tracking needed.",
  },
  LONG_DISTANCE: {
    short: "Long distance",
    badge: "Long distance",
    title: "Long distance",
    description: "Friends in different cities. Track purchased, shipped and delivered.",
  },
};
