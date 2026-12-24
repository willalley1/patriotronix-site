import { existsSync } from "node:fs";

import { afterEach, describe, expect, it } from "vitest";

import { counselApprovedIndexing, isIndexed } from "./indexing";
import { pageMetadata } from "./metadata";
import { pages } from "./pages";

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
    expect(isIndexed(pages.legal)).toBe(false);
    expect(pageMetadata("legalPrivacy").robots).toEqual({ index: false, follow: true });

    process.env.NEXT_PUBLIC_LEGAL_INDEXED = "yes";
    expect(counselApprovedIndexing()).toBe(false);

    process.env.NEXT_PUBLIC_LEGAL_INDEXED = "ON";
    expect(counselApprovedIndexing()).toBe(false);
  });

  it("is on only for the exact value 'on'", () => {
    process.env.NEXT_PUBLIC_LEGAL_INDEXED = "on";
    expect(counselApprovedIndexing()).toBe(true);
    expect(isIndexed(pages.legal)).toBe(true);
    expect(pageMetadata("legalPrivacy").robots).toEqual({ index: true, follow: true });
  });

  it("gates exactly the legal documents", () => {
    const gated = Object.values(pages)
      .filter((page) => page.indexed === "after-counsel")
      .map((page) => page.path);
    expect(gated).toEqual([
      "/legal",
      "/legal/privacy",
      "/legal/terms",
      "/legal/store",
      "/legal/accessibility",
      "/legal/meridian",
      "/legal/claims",
    ]);
  });

  it("lists /meridian without waiting for the gate (owner's decision)", () => {
    delete process.env.NEXT_PUBLIC_LEGAL_INDEXED;
    expect(pageMetadata("meridian").robots).toEqual({ index: true, follow: true });
  });
});

describe("pageMetadata", () => {
  it("gives every page its own title, address and preview image", () => {
    const all = Object.keys(pages).map((key) => pageMetadata(key as keyof typeof pages));
    for (const field of ["title", "url", "images"] as const) {
      const values = all.map((metadata) => JSON.stringify(metadata.openGraph?.[field]));
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it("has a committed preview image for every page", () => {
    for (const page of Object.values(pages)) {
      expect(existsSync(`public/og/${page.image}`), page.image).toBe(true);
    }
  });
});
