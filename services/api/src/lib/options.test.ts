import { describe, expect, it } from "vitest";
import { handler } from "../index";

const ev = (method: string, claims?: Record<string, string>) => ({
  rawPath: "/events", requestContext: { http: { method }, authorizer: claims ? { jwt: { claims } } : undefined },
}) as never;

describe("CORS preflight and sign-in", () => {
  it("answers an unauthenticated OPTIONS request with 204", async () => {
    expect(await handler(ev("OPTIONS"))).toMatchObject({ statusCode: 204 });
  });
  it("still refuses an unauthenticated GET", async () => {
    expect(await handler(ev("GET"))).toMatchObject({ statusCode: 401 });
  });
});
