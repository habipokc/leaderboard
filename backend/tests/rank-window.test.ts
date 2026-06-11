import { describe, expect, it } from "vitest";
import { neighborWindow } from "../src/lib/rank-window.js";

describe("neighborWindow", () => {
  it("centers the window in the middle of a large set", () => {
    expect(neighborWindow(500, 100_000)).toEqual({ start: 497, end: 502 });
  });
  it("clamps at the top", () => {
    expect(neighborWindow(1, 100_000)).toEqual({ start: 0, end: 3 });
    expect(neighborWindow(0, 100_000)).toEqual({ start: 0, end: 2 });
  });
  it("clamps at the bottom", () => {
    expect(neighborWindow(99_999, 100_000)).toEqual({ start: 99_996, end: 99_999 });
  });
  it("handles tiny populations", () => {
    expect(neighborWindow(1, 3)).toEqual({ start: 0, end: 2 });
  });
});
