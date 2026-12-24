import { describe, expect, it } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

import { consumeRateLimit, rateBucketForIp } from "./rate-limit";
import { verifyTurnstile } from "../turnstile";

describe("consumeRateLimit", () => {
  it("allows up to the limit in one window and resets after the window", async () => {
    const { db, close } = createTestD1();
    try {
      const now = 1_000_000;
      expect(await consumeRateLimit(db, "notify:test", 2, 60_000, now)).toBe(true);
      expect(await consumeRateLimit(db, "notify:test", 2, 60_000, now + 10)).toBe(true);
      expect(await consumeRateLimit(db, "notify:test", 2, 60_000, now + 20)).toBe(false);
      expect(await consumeRateLimit(db, "notify:test", 2, 60_000, now + 60_000)).toBe(true);
    } finally {
      close();
    }
  });

  it("rejects invalid bucket or limits without touching the table", async () => {
    const { db, close } = createTestD1();
    try {
      expect(await consumeRateLimit(db, "", 2, 1000)).toBe(false);
      expect(await consumeRateLimit(db, "bucket", 0, 1000)).toBe(false);
      expect(await consumeRateLimit(db, "bucket", 2, 0)).toBe(false);
    } finally {
      close();
    }
  });
});

describe("rateBucketForIp", () => {
  it("hashes the IP with the day and changes on the next day", async () => {
    const day = Date.UTC(2026, 11, 16, 12);
    const first = await rateBucketForIp("notify", "203.0.113.9", day);
    const again = await rateBucketForIp("notify", "203.0.113.9", day + 1000);
    const nextDay = await rateBucketForIp("notify", "203.0.113.9", day + 24 * 60 * 60 * 1000);
    expect(first).toBe(again);
    expect(first).not.toBe(nextDay);
    expect(first).not.toContain("203.0.113.9");
  });
});

describe("verifyTurnstile", () => {
  it("skips when no secret is configured and requires a token once configured", async () => {
    expect(await verifyTurnstile(undefined, "")).toEqual({ ok: true, skipped: true });
    expect(await verifyTurnstile("placeholder", "")).toEqual({ ok: true, skipped: true });
    expect(await verifyTurnstile("secret-key", "  ")).toEqual({
      ok: false,
      reason: "missing_token",
    });
  });

  it("maps provider success, rejection, HTTP failure and network failure", async () => {
    const secret = "secret-key";
    const response = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });

    expect(
      await verifyTurnstile(secret, "token", {
        fetchImpl: (async () => response({ success: true })) as typeof fetch,
      }),
    ).toEqual({ ok: true, skipped: false });
    expect(
      await verifyTurnstile(secret, "token", {
        fetchImpl: (async () => response({ success: false })) as typeof fetch,
      }),
    ).toEqual({ ok: false, reason: "rejected" });
    expect(
      await verifyTurnstile(secret, "token", {
        fetchImpl: (async () => response({}, 500)) as typeof fetch,
      }),
    ).toEqual({ ok: false, reason: "unavailable" });
    expect(
      await verifyTurnstile(secret, "token", {
        fetchImpl: (async () => {
          throw new Error("offline");
        }) as typeof fetch,
      }),
    ).toEqual({ ok: false, reason: "unavailable" });
  });
});
