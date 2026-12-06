import type { PipelineCycleSummary, PipelineTrace } from "./schemas";

/**
 * Recorded-shape fixtures for the public demo (plan §7.3). They replay Meridian's
 * pipeline schema on a loop; nothing here is fetched from a venue, a live system or
 * a backtest, and no figure on the board is a trading result.
 */
type GateDef = {
  stage: PipelineTrace["stage"];
  gateId: string;
  inputName: string;
  threshold: string;
  comparator: "lt" | "le" | "gt" | "ge";
};

type InstrumentDef = {
  instrumentId: string;
  venueId: PipelineTrace["venue_id"];
  underlying: string;
  assetClass: PipelineTrace["asset_class"];
};

type Row = readonly [pass: number, reject: number, pending: number, reason?: string];

type TraceSpec = readonly [
  gateIndex: number,
  instrumentIndex: number,
  outcome: "pass" | "reject" | "pending" | "skipped",
  value: string,
  reason?: string,
];

const BASE_NS = 1_795_910_400_000_000_000;

const GATES: readonly GateDef[] = [
  {
    stage: "universe",
    gateId: "universe.symbol_allowlist",
    inputName: "listed_symbols",
    threshold: "0",
    comparator: "gt",
  },
  {
    stage: "data_quality",
    gateId: "data_quality.quote_freshness",
    inputName: "quote_age_ms",
    threshold: "1500",
    comparator: "lt",
  },
  {
    stage: "data_quality",
    gateId: "data_quality.spread_bps",
    inputName: "spread_bps",
    threshold: "8",
    comparator: "le",
  },
  {
    stage: "regime",
    gateId: "regime.trend_filter",
    inputName: "trend_score",
    threshold: "0.30",
    comparator: "ge",
  },
  {
    stage: "strategy",
    gateId: "strategy.ema_cross.adx",
    inputName: "adx",
    threshold: "25",
    comparator: "ge",
  },
  {
    stage: "confluence",
    gateId: "confluence.timeframe_alignment",
    inputName: "aligned_timeframes",
    threshold: "3",
    comparator: "ge",
  },
  {
    stage: "risk",
    gateId: "risk.position_limit",
    inputName: "position_pct",
    threshold: "2.5",
    comparator: "le",
  },
  {
    stage: "risk",
    gateId: "risk.daily_loss",
    inputName: "daily_loss_pct",
    threshold: "2.0",
    comparator: "le",
  },
  {
    stage: "oms",
    gateId: "oms.venue_health",
    inputName: "venue_latency_ms",
    threshold: "250",
    comparator: "le",
  },
];

const INSTRUMENTS: readonly InstrumentDef[] = [
  {
    instrumentId: "kraken:PBTCUC",
    venueId: "kraken",
    underlying: "BTC",
    assetClass: "crypto",
  },
  {
    instrumentId: "coinbase:BTC-PERP",
    venueId: "coinbase",
    underlying: "BTC",
    assetClass: "crypto",
  },
  {
    instrumentId: "kalshi:KXBTC-26DEC31",
    venueId: "kalshi",
    underlying: "BTC",
    assetClass: "crypto",
  },
  {
    instrumentId: "kraken:PETHUC",
    venueId: "kraken",
    underlying: "ETH",
    assetClass: "crypto",
  },
  {
    instrumentId: "coinbase:ETH-PERP",
    venueId: "coinbase",
    underlying: "ETH",
    assetClass: "crypto",
  },
];

const SCANS = [
  "01JDQ8Z5K3M4N5P6Q7R8S9T0VS",
  "01JDQ8Z5K3M4N5P6Q7R8S9T0VT",
  "01JDQ8Z5K3M4N5P6Q7R8S9T0VV",
] as const;

const VENUES: PipelineCycleSummary["venues"][] = [
  [
    { venue_id: "kalshi", scanned_count: 84, ignored_count: 2 },
    { venue_id: "coinbase", scanned_count: 96, ignored_count: 1 },
    { venue_id: "kraken", scanned_count: 132, ignored_count: 4 },
  ],
  [
    { venue_id: "kalshi", scanned_count: 88, ignored_count: 1 },
    { venue_id: "coinbase", scanned_count: 101, ignored_count: 2 },
    { venue_id: "kraken", scanned_count: 129, ignored_count: 3 },
  ],
  [
    { venue_id: "kalshi", scanned_count: 79, ignored_count: 3 },
    { venue_id: "coinbase", scanned_count: 94, ignored_count: 2 },
    { venue_id: "kraken", scanned_count: 133, ignored_count: 5 },
  ],
];

const ROWS: readonly Row[][] = [
  [
    [312, 0, 0],
    [309, 3, 0, "quote_stale"],
    [301, 8, 0, "spread_wide"],
    [214, 87, 0, "trend_below_min"],
    [21, 193, 0, "adx_below_min"],
    [11, 10, 0, "timeframes_unbalanced"],
    [9, 2, 0, "position_too_large"],
    [9, 0, 0],
    [9, 0, 0],
  ],
  [
    [318, 0, 0],
    [316, 2, 0, "quote_stale"],
    [309, 7, 0, "spread_wide"],
    [228, 81, 0, "trend_below_min"],
    [26, 202, 0, "adx_below_min"],
    [14, 12, 0, "timeframes_unbalanced"],
    [11, 3, 0, "position_too_large"],
    [10, 1, 0, "daily_loss_limit"],
    [10, 0, 0],
  ],
  [
    [306, 0, 0],
    [303, 3, 0, "quote_stale"],
    [295, 8, 0, "spread_wide"],
    [207, 88, 0, "trend_below_min"],
    [18, 189, 5, "adx_below_min"],
    [9, 9, 3, "timeframes_unbalanced"],
    [8, 1, 2, "position_too_large"],
    [8, 0, 0],
    [8, 0, 0],
  ],
];

const TRACES: readonly TraceSpec[][] = [
  [
    [0, 0, "pass", "312"],
    [1, 2, "reject", "1840", "quote_stale"],
    [2, 1, "reject", "11.6", "spread_wide"],
    [3, 3, "pass", "0.62"],
    [4, 4, "reject", "18", "adx_below_min"],
    [5, 1, "pass", "3"],
    [6, 0, "pass", "1.2"],
    [8, 2, "pass", "84"],
  ],
  [
    [0, 1, "pass", "318"],
    [2, 3, "pass", "4.1"],
    [3, 1, "pass", "0.71"],
    [4, 2, "reject", "17", "adx_below_min"],
    [4, 0, "pass", "31"],
    [5, 4, "reject", "2", "timeframes_unbalanced"],
    [6, 1, "pass", "0.9"],
    [7, 2, "pass", "1.8"],
    [8, 3, "pass", "96"],
  ],
  [
    [0, 2, "pass", "306"],
    [1, 4, "reject", "2200", "quote_stale"],
    [2, 0, "pass", "5.2"],
    [3, 2, "pass", "0.44"],
    [4, 1, "reject", "19", "adx_below_min"],
    [5, 3, "pass", "3"],
    [6, 0, "reject", "3.1", "position_too_large"],
    [7, 4, "pass", "0.2"],
    [8, 1, "pass", "102"],
  ],
];

const EMPTY_ROW: Row = [0, 0, 0];

function buildCycle(index: number): PipelineCycleSummary {
  const scanId = SCANS[index] ?? SCANS[0];
  const rows = ROWS[index] ?? [];
  const venues = VENUES[index] ?? VENUES[0] ?? [];

  return {
    scan_id: scanId,
    cycle_start_ts_ns: BASE_NS + index * 42_000_000,
    cycle_end_ts_ns: BASE_NS + index * 42_000_000 + 40_000_000,
    venues,
    gates: GATES.map((gate, gateIndex) => {
      const row = rows[gateIndex] ?? EMPTY_ROW;
      const [pass, reject, pending, reason] = row;
      return {
        stage: gate.stage,
        gate_id: gate.gateId,
        pass_count: pass,
        reject_count: reject,
        pending_count: pending,
        reject_reasons: reason && reject > 0 ? { [reason]: reject } : {},
      };
    }),
    trace_sample_every_count: 16,
    cycle_latency_ms: 40 + index * 3,
  };
}

function buildTrace(index: number, spec: TraceSpec, offset: number): PipelineTrace | null {
  const scanId = SCANS[index] ?? SCANS[0];
  const gate = GATES[spec[0]];
  const instrument = INSTRUMENTS[spec[1]];
  if (!scanId || !gate || !instrument) {
    return null;
  }

  const [, , outcome, value, reason] = spec;

  return {
    scan_id: scanId,
    instrument_id: instrument.instrumentId,
    venue_id: instrument.venueId,
    underlying: instrument.underlying,
    asset_class: instrument.assetClass,
    stage: gate.stage,
    gate_id: gate.gateId,
    ...(gate.stage === "strategy" ? { strategy_id: "ema_cross" } : {}),
    outcome,
    inputs: [
      {
        name: gate.inputName,
        value,
        threshold: gate.threshold,
        comparator: gate.comparator,
      },
    ],
    ...(outcome === "reject" ? { reason: reason ?? "gate_reject" } : {}),
    near_miss: false,
    stage_ts_ns: BASE_NS + index * 42_000_000 + offset * 1_000_000,
  };
}

export const fixtureTicks = SCANS.map((scanId, index) => ({
  summary: buildCycle(index),
  traces: (TRACES[index] ?? [])
    .map((spec, specIndex) => buildTrace(index, spec, specIndex * 3))
    .filter((trace): trace is PipelineTrace => trace !== null),
  label: scanId,
}));
