import { describe, expect, it } from "vitest";
import { weekId, lbKey, poolKey, weekEndUtc } from "../src/lib/week.js";

describe("ISO week helpers", () => {
  it("computes a plain mid-year week", () => {
    expect(weekId(new Date(Date.UTC(2026, 5, 10)))).toBe("2026-W24");
  });

  it("assigns Dec 29 2025 to 2026-W01 (year boundary)", () => {
    expect(weekId(new Date(Date.UTC(2025, 11, 29)))).toBe("2026-W01");
  });

  it("assigns Jan 1 2021 to 2020-W53 (53-week year)", () => {
    expect(weekId(new Date(Date.UTC(2021, 0, 1)))).toBe("2020-W53");
  });

  it("builds hash-tagged redis keys from a week id (same cluster slot)", () => {
    expect(lbKey("2026-W24")).toBe("lb:{2026-W24}");
    expect(poolKey("2026-W24")).toBe("pool:{2026-W24}");
  });
});

describe("weekEndUtc", () => {
  it("returns next Monday 00:00 UTC for a mid-week date", () => {
    expect(weekEndUtc(new Date(Date.UTC(2026, 5, 10))).toISOString()).toBe(
      "2026-06-15T00:00:00.000Z",
    );
  });
  it("returns the following Monday when called on a Monday", () => {
    expect(weekEndUtc(new Date(Date.UTC(2026, 5, 8))).toISOString()).toBe(
      "2026-06-15T00:00:00.000Z",
    );
  });
  it("returns next day when called on a Sunday", () => {
    expect(weekEndUtc(new Date(Date.UTC(2026, 5, 14))).toISOString()).toBe(
      "2026-06-15T00:00:00.000Z",
    );
  });
  it("crosses the year boundary correctly", () => {
    expect(weekEndUtc(new Date(Date.UTC(2025, 11, 29))).toISOString()).toBe(
      "2026-01-05T00:00:00.000Z",
    );
  });
});
