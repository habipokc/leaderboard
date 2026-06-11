import { describe, expect, it } from "vitest";
import { nextWeekId } from "../src/lib/current-week.js";

describe("nextWeekId", () => {
  it("appends -2 to a calendar week id with no suffix", () => {
    expect(nextWeekId("2026-W24")).toBe("2026-W24-2");
  });
  it("increments an existing numeric suffix", () => {
    expect(nextWeekId("2026-W24-2")).toBe("2026-W24-3");
    expect(nextWeekId("2026-W24-9")).toBe("2026-W24-10");
  });
  it("works across year-boundary week ids", () => {
    expect(nextWeekId("2025-W52")).toBe("2025-W52-2");
  });
});
