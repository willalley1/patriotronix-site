import { describe, expect, it } from "vitest";

import {
  fetchPublic,
  isPublicRecordEnabled,
  loadPublicRecord,
  mapPublicStatus,
  MeridianTimeoutError,
  meridianApiOrigin,
  parsePublicRecordsResponse,
  parsePublicStatusResponse,
  preLiveHeadline,
  PUBLIC_RECORD_DISCLAIMER,
  publicRecordSchema,
} from "./meridian";

const disclaimer = PUBLIC_RECORD_DISCLAIMER;

function modeRecord(overrides: Record<string, unknown> = {}) {
  return {
    record_id: "mode-1",
    record_type: "mode",
    account_mode: "live",
    source_ts_ns: "1700000000000000000",
    published_at_ts_ns: "1700000001000000000",
    publish_delay_s: 1800,
    data: { mode: "live", stale: false },
    ...overrides,
  };
}

function statusEnvelope(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    status: "live",
    mode: modeRecord(),
    disclaimer,
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("Meridian feature flags and origin", () => {
  it("defaults the public record feature flag to off and only accepts 'on'", () => {
    expect(isPublicRecordEnabled(undefined)).toBe(false);
    expect(isPublicRecordEnabled("")).toBe(false);
    expect(isPublicRecordEnabled("off")).toBe(false);
    expect(isPublicRecordEnabled("true")).toBe(false);
    expect(isPublicRecordEnabled("ON")).toBe(false);
    expect(isPublicRecordEnabled("on")).toBe(true);
  });

  it("validates the configured origin and falls back to the Meridian host", () => {
    expect(meridianApiOrigin(undefined)).toBe("https://meridian.patriotronix.com");
    expect(meridianApiOrigin("not a url")).toBe("https://meridian.patriotronix.com");
    expect(meridianApiOrigin("ftp://example.com")).toBe("https://meridian.patriotronix.com");
    expect(meridianApiOrigin("https://edge.example.com/some/path")).toBe("https://edge.example.com");
  });

  it("uses approved pre-live wording until a date is approved", () => {
    expect(preLiveHeadline(null)).toBe("Live track record begins on a date to be announced.");
    expect(preLiveHeadline("  ")).toBe("Live track record begins on a date to be announced.");
    expect(preLiveHeadline("March 3, 2027")).toBe("Live track record begins on March 3, 2027.");
  });
});

describe("public record schema", () => {
  it("accepts a valid mode record and status envelope", () => {
    expect(publicRecordSchema.safeParse(modeRecord()).success).toBe(true);
    const parsed = parsePublicStatusResponse(statusEnvelope());
    expect(parsed.ok).toBe(true);
  });

  it("accepts a valid pre-live envelope with no mode record", () => {
    const parsed = parsePublicStatusResponse({
      ok: true,
      status: "pre_live",
      message: "Meridian is pre-launch.",
      mode: null,
      disclaimer,
    });
    expect(parsed.ok).toBe(true);
  });

  it("rejects unknown fields and non-mode records in the mode slot", () => {
    expect(
      parsePublicStatusResponse({ ...statusEnvelope(), extra: "nope" }).ok,
    ).toBe(false);
    expect(
      parsePublicStatusResponse({
        ...statusEnvelope(),
        mode: modeRecord({ record_type: "trade" }),
      }).ok,
    ).toBe(false);
    expect(
      parsePublicStatusResponse({
        ...statusEnvelope(),
        mode: modeRecord({ ok: "unexpected" }),
      }).ok,
    ).toBe(false);
  });

  it("enforces the allow-listed data shape and minimum publish delay", () => {
    expect(
      publicRecordSchema.safeParse(modeRecord({ data: { mode: "live", secret: "x" } })).success,
    ).toBe(false);
    expect(publicRecordSchema.safeParse(modeRecord({ publish_delay_s: 1799 })).success).toBe(false);
    expect(
      publicRecordSchema.safeParse(
        modeRecord({ data: { mode: "paper" } }),
      ).success,
    ).toBe(false);
    expect(
      publicRecordSchema.safeParse(
        modeRecord({
          record_type: "stats",
          data: { total_trades: 12, net_pnl_usd: "1.23", email: "leak@example.com" },
        }),
      ).success,
    ).toBe(false);
    expect(
      publicRecordSchema.safeParse(
        modeRecord({
          record_type: "stats",
          data: { total_trades: 12, net_pnl_usd: "1.23", win_rate_pct: "55.5" },
        }),
      ).success,
    ).toBe(true);
  });

  it("parses a records envelope and rejects a missing disclaimer", () => {
    const record = modeRecord();
    expect(
      parsePublicRecordsResponse({
        ok: true,
        status: "live",
        records: [record],
        disclaimer,
      }).ok,
    ).toBe(true);
    expect(
      parsePublicRecordsResponse({
        ok: true,
        status: "live",
        records: [record],
      }).ok,
    ).toBe(false);
  });
});

describe("mapPublicStatus", () => {
  it("maps pre-live to an honest pre-launch payload with no fields", () => {
    const parsed = parsePublicStatusResponse({
      ok: true,
      status: "pre_live",
      mode: null,
      disclaimer,
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(mapPublicStatus(parsed.value)).toEqual({
      state: "pre_live",
      mode: null,
      delayS: null,
      disclaimer,
      fields: [],
    });
  });

  it("maps live mode records verbatim into display fields", () => {
    const parsed = parsePublicStatusResponse(statusEnvelope());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const payload = mapPublicStatus(parsed.value);
    expect(payload.state).toBe("live");
    expect(payload.delayS).toBe(1800);
    expect(payload.mode).toMatchObject({
      recordId: "mode-1",
      accountMode: "live",
      mode: "live",
      stale: false,
    });
    expect(payload.fields).toEqual([
      { label: "Mode", value: "live" },
      { label: "Stale flag", value: "false" },
      { label: "Account mode", value: "live" },
      { label: "Publish delay (s)", value: "1800" },
      { label: "Source timestamp (ns)", value: "1700000000000000000" },
      { label: "Published timestamp (ns)", value: "1700000001000000000" },
    ]);
  });

  it("maps stale, missing-mode and malformed live envelopes to unavailable", () => {
    const stale = parsePublicStatusResponse(
      statusEnvelope({ status: "stale", mode: null }),
    );
    expect(stale.ok).toBe(true);
    if (stale.ok) expect(mapPublicStatus(stale.value).state).toBe("unavailable");

    const missing = parsePublicStatusResponse(statusEnvelope({ mode: null }));
    expect(missing.ok).toBe(true);
    if (missing.ok) expect(mapPublicStatus(missing.value).state).toBe("unavailable");
  });
});

describe("loadPublicRecord failures", () => {
  it("returns live and pre-live payloads as cacheable", async () => {
    let seenUrl = "";
    const live = await loadPublicRecord({
      fetchImpl: (async (url: string | URL | Request) => {
        seenUrl = String(url);
        return jsonResponse(statusEnvelope());
      }) as typeof fetch,
    });
    expect(seenUrl).toBe("https://meridian.patriotronix.com/api/public/status");
    expect(live.cacheable).toBe(true);
    expect(live.payload.state).toBe("live");

    const preLive = await loadPublicRecord({
      fetchImpl: (async () =>
        jsonResponse({ ok: true, status: "pre_live", mode: null, disclaimer })) as typeof fetch,
    });
    expect(preLive.cacheable).toBe(true);
    expect(preLive.payload.state).toBe("pre_live");
  });

  it("maps HTTP errors, invalid JSON, schema failures and network errors to unavailable", async () => {
    const cases: Array<typeof fetch> = [
      (async () => jsonResponse({ error: "down" }, 503)) as typeof fetch,
      (async () => new Response("<html>not json</html>", { status: 200 })) as typeof fetch,
      (async () => jsonResponse({ ok: true, status: "live" })) as typeof fetch,
      (async () => {
        throw new Error("offline");
      }) as typeof fetch,
    ];
    for (const fetchImpl of cases) {
      const result = await loadPublicRecord({ fetchImpl });
      expect(result.cacheable).toBe(false);
      expect(result.payload.state).toBe("unavailable");
      expect(result.payload.fields).toEqual([]);
      expect(result.payload.mode).toBeNull();
    }
  });

  it("times out a hanging upstream request without throwing", async () => {
    const hanging = ((_url: string | URL | Request, init?: RequestInit) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof fetch;

    await expect(
      fetchPublic("/api/public/status", { fetchImpl: hanging, timeoutMs: 5 }),
    ).rejects.toBeInstanceOf(MeridianTimeoutError);

    const result = await loadPublicRecord({ fetchImpl: hanging, timeoutMs: 5 });
    expect(result.cacheable).toBe(false);
    expect(result.payload.state).toBe("unavailable");
  });
});
