import { describe, expect, it } from "vitest";

import {
  featuredCardBrand,
  parseSpecs,
  selectInStockCards,
  specsToJson,
} from "./catalog";
import type { ProductCard } from "./types";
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

describe("featured shelf honesty", () => {
  const card = (id: string, stock: number | undefined): ProductCard =>
    ({ id, stock_total: stock }) as ProductCard;

  it("excludes sold-out products and backfills to the limit", () => {
    const cards = [card("a", 0), card("b", 5), card("c", 0), card("d", 2), card("e", 9)];
    expect(selectInStockCards(cards, 3).map((c) => c.id)).toEqual(["b", "d", "e"]);
  });

  it("returns an empty shelf when nothing is in stock", () => {
    expect(selectInStockCards([card("a", 0), card("b", undefined)], 3)).toEqual([]);
  });

  it("suppresses supplier names imported as brand, keeps real brands", () => {
    expect(featuredCardBrand("CJ Dropshipping")).toBe("");
    expect(featuredCardBrand(" Printify ")).toBe("");
    expect(featuredCardBrand("Prodigi")).toBe("");
    expect(featuredCardBrand("Patriotronix")).toBe("Patriotronix");
  });
});
