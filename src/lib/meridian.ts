import { z } from "zod";

export const MERIDIAN_DEFAULT_ORIGIN = "https://meridian.patriotronix.com";
export const PUBLIC_RECORD_POLL_MS = 60_000;

export const PUBLIC_RECORD_DISCLAIMER =
  "Public records are live-only and delayed by at least 30 minutes. Nothing here is financial advice, an offer or a solicitation to trade.";

export type PublicRecordState = "pre_live" | "live" | "unavailable";

/** Read the Meridian edge origin. No secret; only a public https base URL. */
export function meridianApiOrigin(configured = process.env.MERIDIAN_API_ORIGIN): string {
  const value = configured?.trim();
  if (!value) {
    return MERIDIAN_DEFAULT_ORIGIN;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return MERIDIAN_DEFAULT_ORIGIN;
    }
    return url.origin;
  } catch {
    return MERIDIAN_DEFAULT_ORIGIN;
  }
}

export function isPublicRecordEnabled(
  value = process.env.NEXT_PUBLIC_PUBLIC_RECORD,
): boolean {
  return value === "on";
}

const decimalStr = z.string().regex(/^-?\d+(\.\d+)?$/);
const nonEmptyIdStr = z.string().min(1).max(128);
const nonNegativeIntStr = z.string().regex(/^(0|[1-9][0-9]*)$/);
const tsNsString = z.string().regex(/^(0|[1-9][0-9]*)$/);

export const PUBLIC_RECORD_TYPES = [
  "trade",
  "position",
  "equity_point",
  "stats",
  "pipeline_trace",
  "pipeline_cycle_summary",
  "mode",
] as const;

export type PublicRecordType = (typeof PUBLIC_RECORD_TYPES)[number];

export const publicModeDataSchema = z
  .object({
    mode: z.enum(["live", "live_small"]).optional(),
    stale: z.boolean().optional(),
  })
  .strict();

export const publicStatsDataSchema = z
  .object({
    total_trades: z.number().int().nonnegative().optional(),
    win_rate_pct: decimalStr.optional(),
    sharpe_ratio: decimalStr.optional(),
    max_drawdown_pct: decimalStr.optional(),
    net_pnl_usd: decimalStr.optional(),
    return_pct: decimalStr.optional(),
  })
  .strict();

const publicTradeDataSchema = z
  .object({
    instrument_id: nonEmptyIdStr.optional(),
    venue_id: nonEmptyIdStr.optional(),
    side: z.enum(["buy", "sell"]).optional(),
    price: decimalStr.optional(),
    size_pct: decimalStr.optional(),
    size_qty: decimalStr.optional(),
    fee_usd: decimalStr.optional(),
    realized_pnl_usd: decimalStr.optional(),
    ts_ns: nonNegativeIntStr.optional(),
  })
  .strict();

const publicPositionDataSchema = z
  .object({
    instrument_id: nonEmptyIdStr.optional(),
    venue_id: nonEmptyIdStr.optional(),
    side: z.enum(["long", "short", "flat"]).optional(),
    size_pct: decimalStr.optional(),
    size_qty: decimalStr.optional(),
    entry_price: decimalStr.optional(),
    mark_price: decimalStr.optional(),
    unrealized_pnl_usd: decimalStr.optional(),
  })
  .strict();

const publicEquityDataSchema = z
  .object({
    equity_usd: decimalStr.optional(),
    realized_pnl_usd: decimalStr.optional(),
    unrealized_pnl_usd: decimalStr.optional(),
    drawdown_pct: decimalStr.optional(),
    ts_ns: nonNegativeIntStr.optional(),
  })
  .strict();

const publicPipelineTraceDataSchema = z
  .object({
    trace_id: nonEmptyIdStr.optional(),
    instrument_id: nonEmptyIdStr.optional(),
    stage: nonEmptyIdStr.optional(),
    outcome: z.enum(["pass", "reject", "neutral"]).optional(),
    reason: z.string().max(128).optional(),
  })
  .strict();

const publicPipelineCycleDataSchema = z
  .object({
    cycle_id: nonEmptyIdStr.optional(),
    scanned_count: z.number().int().nonnegative().optional(),
    passed_count: z.number().int().nonnegative().optional(),
    rejected_count: z.number().int().nonnegative().optional(),
  })
  .strict();

const DATA_SCHEMAS_BY_TYPE: Record<PublicRecordType, z.ZodType<Record<string, unknown>>> = {
  trade: publicTradeDataSchema,
  position: publicPositionDataSchema,
  equity_point: publicEquityDataSchema,
  stats: publicStatsDataSchema,
  pipeline_trace: publicPipelineTraceDataSchema,
  pipeline_cycle_summary: publicPipelineCycleDataSchema,
  mode: publicModeDataSchema,
};

/** Public record allow-list, matching Meridian's publisher filter. */
export const publicRecordSchema = z
  .object({
    record_id: nonEmptyIdStr,
    record_type: z.enum(PUBLIC_RECORD_TYPES),
    account_mode: z.enum(["live", "live_small"]),
    source_ts_ns: tsNsString,
    published_at_ts_ns: tsNsString,
    publish_delay_s: z.number().int().min(1800).max(86400),
    data: z.record(z.string(), z.unknown()),
  })
  .strict()
  .superRefine((record, ctx) => {
    const dataCheck = DATA_SCHEMAS_BY_TYPE[record.record_type].safeParse(record.data);
    if (!dataCheck.success) {
      ctx.addIssue({
        code: "custom",
        path: ["data"],
        message: `data does not match the allow-list for ${record.record_type}`,
      });
    }
  });

export const publicStatusEnvelopeSchema = z
  .object({
    ok: z.literal(true),
    status: z.enum(["pre_live", "live", "stale"]),
    message: z.string().optional(),
    mode: publicRecordSchema.nullable(),
    disclaimer: z.string().min(1),
  })
  .strict();

export const publicRecordsEnvelopeSchema = z
  .object({
    ok: z.literal(true),
    status: z.enum(["pre_live", "live"]),
    message: z.string().optional(),
    records: z.array(publicRecordSchema),
    disclaimer: z.string().min(1),
  })
  .strict();

export type PublicRecord = z.infer<typeof publicRecordSchema>;
export type PublicStatusEnvelope = z.infer<typeof publicStatusEnvelopeSchema>;
export type PublicRecordsEnvelope = z.infer<typeof publicRecordsEnvelopeSchema>;

export function parsePublicStatusResponse(
  input: unknown,
): { ok: true; value: PublicStatusEnvelope } | { ok: false } {
  const parsed = publicStatusEnvelopeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false };
  }
  if (parsed.data.mode && parsed.data.mode.record_type !== "mode") {
    return { ok: false };
  }
  return { ok: true, value: parsed.data };
}

export function parsePublicRecordsResponse(
  input: unknown,
): { ok: true; value: PublicRecordsEnvelope } | { ok: false } {
  const parsed = publicRecordsEnvelopeSchema.safeParse(input);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
}

export type PublicModeView = {
  recordId: string;
  recordType: "mode";
  accountMode: "live" | "live_small";
  sourceTsNs: string;
  publishedAtTsNs: string;
  publishDelayS: number;
  mode?: "live" | "live_small";
  stale?: boolean;
};

export type PublicRecordField = { label: string; value: string };

export type PublicRecordPayload = {
  state: PublicRecordState;
  mode: PublicModeView | null;
  delayS: number | null;
  disclaimer: string;
  fields: PublicRecordField[];
};

export function unavailablePublicRecord(
  disclaimer = PUBLIC_RECORD_DISCLAIMER,
): PublicRecordPayload {
  return { state: "unavailable", mode: null, delayS: null, disclaimer, fields: [] };
}

/** Narrow the Meridian status envelope to the public record panel shape. */
export function mapPublicStatus(envelope: PublicStatusEnvelope): PublicRecordPayload {
  if (envelope.status === "pre_live") {
    return {
      state: "pre_live",
      mode: null,
      delayS: null,
      disclaimer: envelope.disclaimer,
      fields: [],
    };
  }
  if (envelope.status !== "live" || !envelope.mode) {
    return unavailablePublicRecord(envelope.disclaimer);
  }
  const modeRecord = envelope.mode;
  if (modeRecord.record_type !== "mode") {
    return unavailablePublicRecord(envelope.disclaimer);
  }
  const modeData = publicModeDataSchema.safeParse(modeRecord.data);
  if (!modeData.success) {
    return unavailablePublicRecord(envelope.disclaimer);
  }

  const fields: PublicRecordField[] = [];
  if (modeData.data.mode !== undefined) {
    fields.push({ label: "Mode", value: modeData.data.mode });
  }
  if (modeData.data.stale !== undefined) {
    fields.push({ label: "Stale flag", value: String(modeData.data.stale) });
  }
  fields.push(
    { label: "Account mode", value: modeRecord.account_mode },
    { label: "Publish delay (s)", value: String(modeRecord.publish_delay_s) },
    { label: "Source timestamp (ns)", value: modeRecord.source_ts_ns },
    { label: "Published timestamp (ns)", value: modeRecord.published_at_ts_ns },
  );

  return {
    state: "live",
    mode: {
      recordId: modeRecord.record_id,
      recordType: "mode",
      accountMode: modeRecord.account_mode,
      sourceTsNs: modeRecord.source_ts_ns,
      publishedAtTsNs: modeRecord.published_at_ts_ns,
      publishDelayS: modeRecord.publish_delay_s,
      ...(modeData.data.mode !== undefined ? { mode: modeData.data.mode } : {}),
      ...(modeData.data.stale !== undefined ? { stale: modeData.data.stale } : {}),
    },
    delayS: modeRecord.publish_delay_s,
    disclaimer: envelope.disclaimer,
    fields,
  };
}

export function preLiveHeadline(liveDate: string | null | undefined): string {
  const date = liveDate?.trim();
  return date
    ? `Live track record begins on ${date}.`
    : "Live track record begins on a date to be announced.";
}

export class MeridianTimeoutError extends Error {
  constructor() {
    super("Meridian request timed out.");
    this.name = "MeridianTimeoutError";
  }
}

export class MeridianHttpError extends Error {
  status: number;
  constructor(status: number) {
    super(`Meridian returned HTTP ${status}.`);
    this.name = "MeridianHttpError";
    this.status = status;
  }
}

export type FetchPublicOptions = {
  signal?: AbortSignal;
  revalidate?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  baseUrl?: string;
};

/**
 * Server-side fetch against Meridian's public API with a hard 5-second timeout.
 * Browser cross-origin GET is blocked today, so the site always calls from its
 * own Worker route.
 */
export async function fetchPublic(
  path: string,
  options: FetchPublicOptions = {},
): Promise<unknown> {
  const base = options.baseUrl ?? meridianApiOrigin();
  const url = path.startsWith("/") ? `${base}${path}` : `${base}/${path}`;
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5000;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let detachExternal: (() => void) | undefined;

  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      const onAbort = (): void => controller.abort();
      options.signal.addEventListener("abort", onAbort, { once: true });
      detachExternal = () => options.signal?.removeEventListener("abort", onAbort);
    }
  }

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      // Reject before aborting: an abort-aware fetch rejects synchronously when
      // the signal fires, and that error must not win the race over our timeout.
      reject(new MeridianTimeoutError());
      controller.abort();
    }, timeoutMs);
  });

  try {
    const init = {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: options.revalidate ?? 30 },
    } as RequestInit;
    const response = await Promise.race([fetchImpl(url, init), timeoutPromise]);
    if (!response.ok) {
      throw new MeridianHttpError(response.status);
    }
    return await response.json();
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
    detachExternal?.();
  }
}

export type LoadedPublicRecord = {
  payload: PublicRecordPayload;
  cacheable: boolean;
};

/** Fetch and narrow the public status record. Every failure maps to unavailable. */
export async function loadPublicRecord(
  options: FetchPublicOptions = {},
): Promise<LoadedPublicRecord> {
  try {
    const raw = await fetchPublic("/api/public/status", options);
    const parsed = parsePublicStatusResponse(raw);
    if (!parsed.ok) {
      return { payload: unavailablePublicRecord(), cacheable: false };
    }
    const payload = mapPublicStatus(parsed.value);
    return { payload, cacheable: payload.state !== "unavailable" };
  } catch {
    return { payload: unavailablePublicRecord(), cacheable: false };
  }
}
