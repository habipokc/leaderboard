import { describe, expect, it, beforeAll } from "vitest";
import { signPlayerToken, verifyPlayerToken } from "../src/lib/jwt.js";

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

describe("player jwt", () => {
  it("round-trips a player id through sign/verify", () => {
    const token = signPlayerToken("01HABCDEFGHIJKLMNOPQRSTUVW");
    expect(verifyPlayerToken(token)).toEqual({ sub: "01HABCDEFGHIJKLMNOPQRSTUVW" });
  });
  it("rejects a tampered token", () => {
    const token = signPlayerToken("01HABCDEFGHIJKLMNOPQRSTUVW");
    expect(() => verifyPlayerToken(token + "x")).toThrow();
  });
  it("rejects a token signed with a different secret", () => {
    const token = signPlayerToken("01HABCDEFGHIJKLMNOPQRSTUVW");
    process.env.JWT_SECRET = "other-secret";
    expect(() => verifyPlayerToken(token)).toThrow();
    process.env.JWT_SECRET = "test-secret";
  });
});
