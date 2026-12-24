import { describe, expect, it } from "vitest";

import { parseSpecs, specsToJson } from "./catalog";
import { cartWeightG } from "./shipping";
import type { CartLine } from "./types";

describe("specs", () => {
  it("round-trips ordered name/value entries", () => {
    const json = specsToJson([
      { name: "Voltage", value: "3.3 V" },
      { name: "Interface", value: "I2C" },
    ]);
    expect(parseSpecs(json)).toEqual([
      { name: "Voltage", value: "3.3 V" },
      { name: "Interface", value: "I2C" },
    ]);
  });

  it("never throws on bad stored JSON", () => {
    expect(parseSpecs("not json")).toEqual([]);
    expect(parseSpecs("[1,2]")).toEqual([]);
  });
});

describe("cartWeightG", () => {
  it("sums weight times quantity", () => {
    const line = (qty: number, weight: number): CartLine => ({
      variant_id: "v",
      product_id: "p",
      handle: "p",
      product_title: "P",
      variant_title: "Default",
      sku: "SKU",
      price_cents: 100,
      cost_cents: 50,
      weight_g: weight,
      qty,
      stock: 10,
      reserved: 0,
    });
    expect(cartWeightG([line(2, 120), line(1, 40)])).toBe(280);
  });
});
