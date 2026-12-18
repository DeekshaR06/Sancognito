import { describe, expect, it } from "vitest";
import { matchRoute } from "./router";
import { routes } from "../routes";

describe("router", () => {
  it("matches an event route and extracts params", () => {
    const m = matchRoute(routes, "GET", "/events/abc123");
    expect(m?.params).toEqual({ eventId: "abc123" });
  });
  it("matches nested params", () => {
    const m = matchRoute(routes, "POST", "/events/e1/participants/u9/remove");
    expect(m?.params).toEqual({ eventId: "e1", userId: "u9" });
  });
  it("does not match an unknown path", () => {
    expect(matchRoute(routes, "GET", "/nothing")).toBeNull();
  });
  it("has 29 routes", () => expect(routes.length).toBe(29));
});
