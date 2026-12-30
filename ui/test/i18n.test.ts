import { describe, expect, it } from "vitest";
import { bannedHits, missingKeys } from "../src/i18n";

describe("i18n", () => {
  it("every language has every key", () => {
    expect(missingKeys()).toEqual([]);
  });
  it("UI copy has no banned characters or sentence punctuation in Korean", () => {
    expect(bannedHits()).toEqual([]);
  });
});
