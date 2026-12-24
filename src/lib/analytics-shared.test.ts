import { describe, expect, it } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

import {
  ANALYTICS_EVENTS,
  isAnalyticsEventName,
  sanitizeHost,
  sanitizePath,
  sanitizeUtm,
  toAnalyticsRecord,
} from "./analytics-shared";
import {
  ANALYTICS_RETENTION_DAYS,
  cleanupOldAnalytics,
  countAnalyticsEvents,
  listRecentAnalytics,
  recordAnalyticsEvent,
  recordServerEvent,
} from "./analytics";

describe("analytics allow-list", () => {
  it("accepts only plan events", () => {
    for (const event of ANALYTICS_EVENTS) {
      expect(isAnalyticsEventName(event)).toBe(true);
    }
    expect(isAnalyticsEventName("page_view")).toBe(false);
    expect(isAnalyticsEventName("signup")).toBe(false);
    expect(isAnalyticsEventName(42)).toBe(false);
  });

  it("strips queries and fragments, rejects non-paths and limits length", () => {
    expect(sanitizePath("/store/products/board?email=a@b.co#x")).toBe("/store/products/board");
    expect(sanitizePath("https://evil.example/x")).toBe("/");
    expect(sanitizePath("/" + "a".repeat(400)).length).toBe(240);
  });

  it("reduces referrers to a host and UTM values to short tokens", () => {
    expect(sanitizeHost("https://News.Example.com/path?q=1")).toBe("news.example.com");
    expect(sanitizeHost("bad host<script>")).toBe("badhostscript");
    expect(sanitizeHost(undefined)).toBe("");
    expect(sanitizeUtm("  email_news?x=1")).toBe("email_newsx1");
    expect(sanitizeUtm("a".repeat(200)).length).toBe(80);
  });

  it("builds a record with no personal data fields", () => {
    const record = toAnalyticsRecord({
      name: "store_product_view",
      path: "/store/products/board?email=user@example.com",
      referrerHost: "https://search.example.com/?q=private+query",
      utm_source: "newsletter",
      utm_medium: "email",
      utm_campaign: "launch",
    });
    expect(record).toEqual({
      name: "store_product_view",
      path: "/store/products/board",
      referrer_host: "search.example.com",
      utm_source: "newsletter",
      utm_medium: "email",
      utm_campaign: "launch",
    });
    expect(JSON.stringify(record)).not.toContain("user@example.com");
    expect(JSON.stringify(record)).not.toContain("private");
  });
});

describe("analytics storage", () => {
  it("records events and cleans rows older than the retention window", async () => {
    const { db, close } = createTestD1();
    try {
      const now = Date.UTC(2026, 11, 16);
      await recordAnalyticsEvent(
        db,
        { name: "waitlist_view", path: "/meridian?utm_source=bench" },
        now,
      );
      await recordServerEvent(
        db,
        "notify_submit",
        "/store/products/board",
        {
          referrerHost: "https://example.com/private",
        },
        now,
      );
      expect(await countAnalyticsEvents(db)).toBe(2);
      const recent = await listRecentAnalytics(db);
      expect(recent.some((row) => row.name === "waitlist_view")).toBe(true);

      await cleanupOldAnalytics(db, now + (ANALYTICS_RETENTION_DAYS + 1) * 24 * 60 * 60 * 1000);
      expect(await countAnalyticsEvents(db)).toBe(0);
    } finally {
      close();
    }
  });
});
