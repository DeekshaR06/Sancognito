// OWNER: Part C. API tests for permissions, assignment, gift status and reveal.
import { describe, it } from "vitest";
describe.skipIf(!process.env.API_URL)("C: deployed API permissions", () => {
  it.todo("a user cannot read another person's assignment");
});
