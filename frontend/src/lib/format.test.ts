import { describe, expect, it } from "vitest";
import { avatarColor, countryFlag, formatCountdown, formatKurus, formatScore, initials } from "./format";

describe("countryFlag", () => {
  it("maps a 2-letter code to the regional-indicator flag (case-insensitive)", () => {
    // 🇹🇷 = U+1F1F9 U+1F1F7 — codepoint ile karşılaştır (emoji literali encoding'e kırılgan).
    expect(countryFlag("TR")).toBe(String.fromCodePoint(0x1f1f9, 0x1f1f7));
    expect(countryFlag("tr")).toBe(countryFlag("TR"));
  });

  it("falls back to a neutral flag for invalid codes", () => {
    // Geçersiz girişler aynı fallback'i döner ve geçerli bayraktan farklıdır.
    expect(countryFlag("12")).toBe(countryFlag("TUR"));
    expect(countryFlag("TR")).not.toBe(countryFlag("12"));
  });
});

describe("initials", () => {
  it("takes first letters of up to two words, uppercased", () => {
    expect(initials("ada lovelace")).toBe("AL");
    expect(initials("grace")).toBe("G");
  });
});

describe("avatarColor", () => {
  it("is deterministic for the same id", () => {
    expect(avatarColor("player-1")).toBe(avatarColor("player-1"));
  });
});

describe("formatScore", () => {
  it("groups thousands in tr-TR", () => {
    expect(formatScore(1234567)).toBe("1.234.567");
  });
});

describe("formatKurus", () => {
  it("renders integer kurus as TRY scaled by /100", () => {
    // 123456 kuruş → ₺1.234,56 (sembol konumu ICU'ya göre değişebilir; sayı + ₺ kontrol et).
    const out = formatKurus("123456");
    expect(out).toContain("1.234,56");
    expect(out).toContain("₺");
  });
});

describe("formatCountdown", () => {
  it("shows days/hours/minutes for multi-day spans", () => {
    expect(formatCountdown(2 * 86400 + 5 * 3600 + 30 * 60)).toBe("2g 5s 30d");
  });

  it("drops days and shows seconds once under 24h", () => {
    expect(formatCountdown(5 * 3600 + 2 * 60 + 9)).toBe("5s 2d 9sn");
  });
});
