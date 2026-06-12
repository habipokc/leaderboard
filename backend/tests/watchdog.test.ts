import { describe, expect, it } from "vitest";
import { selectStuckWeeks } from "../src/services/watchdog.service.js";

describe("selectStuckWeeks", () => {
  it("returns weeks left in 'distributing' (silent crash mid-distribution)", () => {
    const weeks = [
      { id: "2026-W22", status: "completed" },
      { id: "2026-W23", status: "distributing" },
      { id: "2026-W24", status: "active" },
    ];
    expect(selectStuckWeeks(weeks)).toEqual(["2026-W23"]);
  });

  it("is healthy (empty) when nothing is mid-distribution", () => {
    const weeks = [
      { id: "2026-W23", status: "completed" },
      { id: "2026-W24", status: "active" },
    ];
    expect(selectStuckWeeks(weeks)).toEqual([]);
  });

  it("flags multiple stuck weeks", () => {
    const weeks = [
      { id: "2026-W23", status: "distributing" },
      { id: "2026-W23-2", status: "distributing" },
      { id: "2026-W24", status: "active" },
    ];
    expect(selectStuckWeeks(weeks)).toEqual(["2026-W23", "2026-W23-2"]);
  });

  it("returns empty for no weeks at all", () => {
    expect(selectStuckWeeks([])).toEqual([]);
  });
});
