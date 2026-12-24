import { describe, expect, it } from "vitest";

import { discountAmount, discountProblem } from "./discounts";
import type { DiscountRow } from "./types";

const base: DiscountRow = {
  code: "BENCH10",
  kind: "percent",
  value: 10,
  min_subtotal_cents: 0,
  expires_at: null,
  max_uses: null,
  used: 0,
  active: 1,
  created_at: 0,
};

describe("discountProblem", () => {
  it("accepts an active code with no limits", () => {
    expect(discountProblem(base, 5000)).toBeNull();
  });

  it("rejects inactive, expired, exhausted and below-minimum codes", () => {
    expect(discountProblem({ ...base, active: 0 }, 5000)).toMatch(/not active/);
    expect(discountProblem({ ...base, expires_at: 100 }, 5000, 101)).toMatch(/expired/);
    expect(discountProblem({ ...base, max_uses: 2, used: 2 }, 5000)).toMatch(/used up/);
    expect(discountProblem({ ...base, min_subtotal_cents: 9000 }, 5000)).toMatch(/at least/);
  });
});

describe("discountAmount", () => {
  it("applies percentages and fixed amounts without exceeding the subtotal", () => {
    expect(discountAmount(base, 5000)).toBe(500);
    expect(discountAmount({ ...base, kind: "fixed", value: 700 }, 5000)).toBe(700);
    expect(discountAmount({ ...base, kind: "fixed", value: 9000 }, 5000)).toBe(5000);
  });
});
