import { describe, expect, it } from "vitest";

import { activeProductIssues, notifyInputSchema, productInputSchema } from "./validate";

const completeProduct = {
  description:
    "A development board with an ESP32-S3 module, USB-C power and breakout headers for bench work.",
  specs: [
    { name: "MCU", value: "ESP32-S3" },
    { name: "Voltage", value: "3.3 V" },
    { name: "Interface", value: "USB-C" },
    { name: "GPIO", value: "12" },
    { name: "Weight", value: "18 g" },
  ],
  imageCount: 3,
  datasheetKey: "datasheets/board.pdf",
  box_contents: "1 × board, 2 × headers",
  compatibility_notes: "Works with 3.3 V logic. Level-shift 5 V signals.",
  country_of_origin: "China",
  hs_code: "8543.70",
  variants: [{ weight_g: 18, active: true }],
};

describe("activeProductIssues", () => {
  it("passes a product that meets the full store data standard", () => {
    expect(activeProductIssues(completeProduct)).toEqual([]);
  });

  it("reports every missing field instead of allowing Active", () => {
    const issues = activeProductIssues({
      description: "short",
      specs: completeProduct.specs.slice(0, 4),
      imageCount: 2,
      datasheetKey: null,
      box_contents: "  ",
      compatibility_notes: "",
      country_of_origin: "",
      hs_code: " ",
      variants: [{ weight_g: 0 }],
    });
    expect(issues.map((issue) => issue.field).sort()).toEqual(
      [
        "box_contents",
        "compatibility_notes",
        "country_of_origin",
        "datasheet",
        "description",
        "hs_code",
        "media",
        "specs",
        "variants",
      ].sort(),
    );
  });

  it("requires at least one variant with a shipping weight", () => {
    expect(
      activeProductIssues({ ...completeProduct, variants: [] }).map((issue) => issue.field),
    ).toContain("variants");
  });

  it("allows digital variants to have zero shipping weight", () => {
    expect(
      activeProductIssues({
        ...completeProduct,
        variants: [{ weight_g: 0, active: true, is_digital: true }],
      }),
    ).toEqual([]);
    expect(
      activeProductIssues({
        ...completeProduct,
        variants: [
          { weight_g: 0, active: true, is_digital: true },
          { weight_g: 0, active: true, is_digital: false },
        ],
      }).map((issue) => issue.field),
    ).toContain("variants");
  });
});

describe("productInputSchema", () => {
  it("defaults the new product fields and accepts a valid form payload", () => {
    const parsed = productInputSchema.safeParse({
      title: "Dev board",
      handle: "dev-board",
      brand: "Patriotronix",
      description: "Board description",
      status: "draft",
      specs: [],
      collections: [],
      variants: [
        {
          sku: "DEV-1",
          title: "Default",
          price: "12.34",
          cost: "4.00",
          stock: 2,
          weight_g: 18,
          fulfilment: "self",
          active: true,
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.box_contents).toBe("");
      expect(parsed.data.compatibility_notes).toBe("");
      expect(parsed.data.country_of_origin).toBe("");
      expect(parsed.data.hs_code).toBe("");
      expect(parsed.data.featured).toBe(false);
    }
  });

  it("rejects bad handles and missing variants", () => {
    expect(
      productInputSchema.safeParse({
        title: "Dev board",
        handle: "Bad Handle",
        brand: "",
        description: "",
        status: "draft",
        specs: [],
        collections: [],
        variants: [],
      }).success,
    ).toBe(false);
  });
});

describe("notifyInputSchema", () => {
  it("trims and lowercases a valid email and allows an optional token", () => {
    const parsed = notifyInputSchema.safeParse({
      variant_id: "v1",
      email: "  User@Example.COM ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("user@example.com");
      expect(parsed.data.turnstile_token).toBe("");
    }
  });

  it("rejects an invalid email, missing variant and oversized token", () => {
    expect(notifyInputSchema.safeParse({ variant_id: "v1", email: "nope" }).success).toBe(false);
    expect(notifyInputSchema.safeParse({ variant_id: "", email: "a@b.co" }).success).toBe(false);
    expect(
      notifyInputSchema.safeParse({
        variant_id: "v1",
        email: "a@b.co",
        turnstile_token: "x".repeat(4097),
      }).success,
    ).toBe(false);
  });
});
