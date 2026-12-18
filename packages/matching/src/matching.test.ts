import { describe, expect, it } from "vitest";
import * as m from "./index";

describe("matching package surface", () => {
  it("exports the agreed functions", () => {
    for (const f of ["buildEligibilityGraph", "checkFeasibility", "generateDraw", "previewRecovery", "validateAssignment"]) {
      expect(typeof (m as Record<string, unknown>)[f]).toBe("function");
    }
  });
});
