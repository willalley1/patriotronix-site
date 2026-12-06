import type { PipelineCycleSummary, PipelineTrace } from "./schemas";

export type SignalBoardSource = {
  subscribe: (
    onSummary: (summary: PipelineCycleSummary) => void,
    onTrace: (trace: PipelineTrace) => void,
    hooks?: SignalBoardStreamHooks,
  ) => () => void;
};

export const PIPELINE_STAGE_ORDER = [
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
] as const;

export type BoardViewState =
  | "loading"
  | "empty"
  | "ready"
  | "error"
  | "stale"
  | "stream_error"
  | "reconnecting";

export type SignalBoardStreamHooks = {
  onStreamOpen?: () => void;
  onStreamError?: () => void;
};

export type ChipModel = {
  gate_id: string;
  stage: PipelineTrace["stage"];
  label: string;
  pass_count: number;
  reject_count: number;
  pending_count: number;
  topRejectReasons: { code: string; count: number }[];
  pass_rate_pct: string;
};

export type VenueBusModel = {
  venue_id: PipelineTrace["venue_id"];
  scanned_count: number;
  ignored_count: number;
};

export type BoardModel = {
  scan_id: string;
  venues: VenueBusModel[];
  chips: ChipModel[];
  trace_sample_every_count: number;
  cycle_latency_ms: number;
  samplingLabel: string;
};

export type RejectSparkModel = {
  id: number;
  gate_id: string;
  instrument_id: string;
  reasonTag: string;
  ts_ns: number;
};
