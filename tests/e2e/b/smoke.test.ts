// OWNER: Part B. API tests for events, profiles, draw and recovery run against the deployed API.
import { describe, it } from "vitest";
describe.skipIf(!process.env.API_URL)("B: deployed API smoke", () => {
  it.todo("create event, invite, join, save profile");
});
