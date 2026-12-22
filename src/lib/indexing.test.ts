import { afterEach, describe, expect, it } from "vitest";

import { COUNSEL_GATED_ROUTES, counselApprovedIndexing, legalRobots } from "./indexing";

const original = process.env.NEXT_PUBLIC_LEGAL_INDEXED;

afterEach(() => {
  if (original === undefined) {
    delete process.env.NEXT_PUBLIC_LEGAL_INDEXED;
  } else {
    process.env.NEXT_PUBLIC_LEGAL_INDEXED = original;
  }
});

describe("counselApprovedIndexing", () => {
  it("is off by default and for any value other than exactly 'on'", () => {
    delete process.env.NEXT_PUBLIC_LEGAL_INDEXED;
    expect(counselApprovedIndexing()).toBe(false);
    expect(legalRobots()).toEqual({ index: false, follow: true });

    process.env.NEXT_PUBLIC_LEGAL_INDEXED = "yes";
    expect(counselApprovedIndexing()).toBe(false);

    process.env.NEXT_PUBLIC_LEGAL_INDEXED = "ON";
    expect(counselApprovedIndexing()).toBe(false);
  });

  it("is on only for the exact value 'on'", () => {
    process.env.NEXT_PUBLIC_LEGAL_INDEXED = "on";
    expect(counselApprovedIndexing()).toBe(true);
    expect(legalRobots()).toEqual({ index: true, follow: true });
  });

  it("gates exactly the legal documents and /meridian", () => {
    expect(COUNSEL_GATED_ROUTES).toEqual([
      "/meridian",
      "/legal",
      "/legal/privacy",
      "/legal/terms",
      "/legal/store",
      "/legal/accessibility",
      "/legal/meridian",
      "/legal/claims",
    ]);
  });
});
