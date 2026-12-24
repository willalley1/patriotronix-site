import { describe, expect, it } from "vitest";

import { centsToInput, formatCents, parsePriceToCents, percentOff } from "./money";

describe("parsePriceToCents", () => {
  it("parses whole and fractional dollars exactly", () => {
    expect(parsePriceToCents("12")).toBe(1200);
    expect(parsePriceToCents("12.3")).toBe(1230);
    expect(parsePriceToCents("12.34")).toBe(1234);
    expect(parsePriceToCents("0.05")).toBe(5);
  });

  it("rejects anything that is not a non-negative price", () => {
    for (const raw of ["", "-1", "1.234", "1,20", "abc", ".5", "1."]) {
      expect(parsePriceToCents(raw)).toBeNull();
    }
  });

  it("round-trips through the input format", () => {
    expect(centsToInput(1234)).toBe("12.34");
    expect(parsePriceToCents(centsToInput(5))).toBe(5);
  });
});

describe("formatCents", () => {
  it("formats cents as US dollars", () => {
    expect(formatCents(1234)).toBe("$12.34");
    expect(formatCents(0)).toBe("$0.00");
  });
});

describe("percentOff", () => {
  it("rounds to the nearest cent and clamps the percentage", () => {
    expect(percentOff(1000, 15)).toBe(150);
    expect(percentOff(999, 10)).toBe(100);
    expect(percentOff(1000, 150)).toBe(1000);
    expect(percentOff(1000, -5)).toBe(0);
  });
});
