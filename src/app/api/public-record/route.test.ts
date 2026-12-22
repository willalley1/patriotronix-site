import { afterEach, describe, expect, it } from "vitest";

import { GET } from "./route";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

const disclaimer = "Public records are live-only and delayed by at least 30 minutes.";
const liveRecord = {
  record_id: "mode-1",
  record_type: "mode",
  account_mode: "live",
  source_ts_ns: "1700000000000000000",
  published_at_ts_ns: "1700000001000000000",
  publish_delay_s: 1800,
  data: { mode: "live", stale: false },
};

describe("GET /api/public-record", () => {
  it("returns a narrowed live payload as cacheable", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          ok: true,
          status: "live",
          mode: liveRecord,
          disclaimer,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )) as typeof fetch;

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, s-maxage=30, stale-while-revalidate=60",
    );
    const body = (await response.json()) as { state: string; fields: unknown[] };
    expect(body.state).toBe("live");
    expect(body.fields.length).toBeGreaterThan(0);
  });

  it("returns pre-live as cacheable with no fields or mode", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          ok: true,
          status: "pre_live",
          mode: null,
          disclaimer,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )) as typeof fetch;

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, s-maxage=30, stale-while-revalidate=60",
    );
    expect(await response.json()).toEqual({
      state: "pre_live",
      mode: null,
      delayS: null,
      disclaimer,
      fields: [],
    });
  });

  it("returns unavailable and no-store when the upstream fails or returns junk", async () => {
    for (const fetchImpl of [
      (async () => new Response("down", { status: 503 })) as typeof fetch,
      (async () => new Response(JSON.stringify({ ok: true, data: "nope" }))) as typeof fetch,
    ]) {
      globalThis.fetch = fetchImpl;
      const response = await GET();
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      const body = (await response.json()) as { state: string; fields: unknown[] };
      expect(body.state).toBe("unavailable");
      expect(body.fields).toEqual([]);
    }
  });
});
