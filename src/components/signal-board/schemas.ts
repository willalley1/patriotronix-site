/**
 * Validators for pipeline.v1 wire payloads (meridian-trading shared/schemas/events/pipeline.v1.json).
 * Ported from dashboard/src/signal-board/schemas.ts so the site and the dashboard agree.
 */
import { z } from "zod";

const decimal = z
  .string()
  .max(64)
  .regex(/^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/);

const meridianId = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/);
const venueId = z.enum(["kalshi", "coinbase", "kraken"]);
const instrumentId = z.string().regex(/^(kalshi|coinbase|kraken):[A-Za-z0-9._/-]{1,64}$/);
const underlying = z.string().min(1).max(32);
const assetClass = z.enum(["crypto", "index", "metal", "energy", "fx", "equities"]);
const strategyId = z.string().min(1).max(64);

const pipelineStage = z.enum([
  "universe",
  "data_quality",
  "regime",
  "strategy",
  "confluence",
  "llm_advisory",
  "capital_allocation",
  "risk",
  "oms",
  "position_monitor",
]);

const outcome = z.enum(["pass", "reject", "pending", "skipped"]);
const comparator = z.enum(["lt", "le", "gt", "ge", "eq", "ne", "in_range", "out_of_range"]);

const gateIdPattern = /^[a-z][a-z0-9_.]{0,96}$/;
const gateInputNamePattern = /^[a-z][a-z0-9_.]{0,63}$/;
const rejectReasonKeyPattern = /^[a-z][a-z0-9_]{0,63}$/;

export const gateInputSchema = z
  .object({
    name: z.string().regex(gateInputNamePattern),
    value: decimal,
    threshold: decimal.optional(),
    comparator: comparator.optional(),
    masked_public: z.boolean().optional(),
  })
  .strict();

export const pipelineTraceSchema = z
  .object({
    scan_id: meridianId,
    instrument_id: instrumentId,
    venue_id: venueId,
    underlying,
    asset_class: assetClass,
    stage: pipelineStage,
    gate_id: z.string().regex(gateIdPattern),
    strategy_id: strategyId.optional(),
    outcome,
    inputs: z.array(gateInputSchema),
    reason: z.string().max(80).optional(),
    near_miss: z.boolean().optional(),
    intent_id: meridianId.optional(),
    // Nanosecond timestamps exceed Number.MAX_SAFE_INTEGER; display only, never arithmetic.
    stage_ts_ns: z.number().multipleOf(1).min(0).max(9_223_372_036_854_775_807),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.outcome === "reject" && value.reason === undefined) {
      ctx.addIssue({ code: "custom", message: "reject requires reason", path: ["reason"] });
    }
    if (value.stage === "strategy" && value.strategy_id === undefined) {
      ctx.addIssue({
        code: "custom",
        message: "strategy stage requires strategy_id",
        path: ["strategy_id"],
      });
    }
  });

export const gateCountsSchema = z
  .object({
    stage: pipelineStage,
    gate_id: z.string().regex(gateIdPattern),
    pass_count: z.number().int().min(0),
    reject_count: z.number().int().min(0),
    pending_count: z.number().int().min(0),
    reject_reasons: z.record(z.string().regex(rejectReasonKeyPattern), z.number().int().min(0)),
  })
  .strict();

export const venueBusSchema = z
  .object({
    venue_id: venueId,
    scanned_count: z.number().int().min(0),
    ignored_count: z.number().int().min(0),
  })
  .strict();

export const pipelineCycleSummarySchema = z
  .object({
    scan_id: meridianId,
    cycle_start_ts_ns: z.number().multipleOf(1).min(0).max(9_223_372_036_854_775_807),
    cycle_end_ts_ns: z.number().multipleOf(1).min(0).max(9_223_372_036_854_775_807),
    venues: z.array(venueBusSchema),
    gates: z.array(gateCountsSchema),
    trace_sample_every_count: z.number().int().min(1),
    cycle_latency_ms: z.number().int().min(0),
  })
  .strict();

export type PipelineTrace = z.infer<typeof pipelineTraceSchema>;
export type PipelineCycleSummary = z.infer<typeof pipelineCycleSummarySchema>;

export function parsePipelineTrace(raw: unknown): PipelineTrace | null {
  const result = pipelineTraceSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function parsePipelineCycleSummary(raw: unknown): PipelineCycleSummary | null {
  const result = pipelineCycleSummarySchema.safeParse(raw);
  return result.success ? result.data : null;
}
