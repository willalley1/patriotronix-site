"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  parsePipelineCycleSummary,
  parsePipelineTrace,
  type PipelineCycleSummary,
  type PipelineTrace,
} from "./schemas";
import { samplingLabel } from "./sampling";
import type {
  BoardModel,
  BoardViewState,
  ChipModel,
  SignalBoardSource,
  VenueBusModel,
} from "./types";
import { PIPELINE_STAGE_ORDER } from "./types";

const STALE_AFTER_MS = 3_000;
const INVALID_EVENT_ERROR_THRESHOLD = 50;

function stageRank(stage: ChipModel["stage"]): number {
  const index = PIPELINE_STAGE_ORDER.indexOf(stage);
  return index >= 0 ? index : PIPELINE_STAGE_ORDER.length;
}

/** Short, legible chip labels for the gates the demo replays; anything else falls back. */
const SHORT_LABELS: Record<string, string> = {
  "universe.symbol_allowlist": "allowlist",
  "data_quality.quote_freshness": "freshness",
  "data_quality.spread_bps": "spread",
  "regime.trend_filter": "regime",
  "strategy.ema_cross.adx": "adx",
  "confluence.timeframe_alignment": "alignment",
  "risk.position_limit": "position",
  "risk.daily_loss": "daily loss",
  "oms.venue_health": "venue",
};

function gateLabel(gateId: string): string {
  const known = SHORT_LABELS[gateId];
  if (known) {
    return known.toUpperCase();
  }
  const segment = gateId.split(".").pop() ?? gateId;
  return segment.replace(/_/g, " ").trim().toUpperCase();
}

function topThreeReasons(reasons: Record<string, number>): { code: string; count: number }[] {
  return Object.entries(reasons)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([code, count]) => ({ code, count }));
}

/** Fold engine counters only — idempotent on replay of the same scan_id payload. */
function foldSummary(summary: PipelineCycleSummary): BoardModel {
  const venues: VenueBusModel[] = summary.venues.map((venue) => ({
    venue_id: venue.venue_id,
    scanned_count: venue.scanned_count,
    ignored_count: venue.ignored_count,
  }));

  const sortedGates = [...summary.gates].sort((a, b) => {
    const rank = stageRank(a.stage) - stageRank(b.stage);
    if (rank !== 0) {
      return rank;
    }
    return a.gate_id.localeCompare(b.gate_id);
  });

  const chips: ChipModel[] = sortedGates.map((gate) => {
    const total = gate.pass_count + gate.reject_count + gate.pending_count;
    return {
      gate_id: gate.gate_id,
      stage: gate.stage,
      label: gateLabel(gate.gate_id),
      pass_count: gate.pass_count,
      reject_count: gate.reject_count,
      pending_count: gate.pending_count,
      topRejectReasons: topThreeReasons(gate.reject_reasons),
      pass_rate_pct: total > 0 ? ((gate.pass_count / total) * 100).toFixed(1) : "0.0",
    };
  });

  return {
    scan_id: summary.scan_id,
    venues,
    chips,
    trace_sample_every_count: summary.trace_sample_every_count,
    cycle_latency_ms: summary.cycle_latency_ms,
    samplingLabel: samplingLabel(summary.trace_sample_every_count),
  };
}

function isSummaryEmpty(summary: PipelineCycleSummary): boolean {
  const scanned = summary.venues.reduce((total, venue) => total + venue.scanned_count, 0);
  return scanned === 0 && summary.gates.length === 0;
}

export type UseBoardModelOptions = {
  source: SignalBoardSource;
  staleFlag?: boolean;
};

export type UseBoardModelResult = {
  viewState: BoardViewState;
  model: BoardModel | null;
  invalidEventCount: number;
  setTraceHandler: (handler: (trace: PipelineTrace) => void) => void;
};

export function useBoardModel({
  source,
  staleFlag = false,
}: UseBoardModelOptions): UseBoardModelResult {
  const [model, setModel] = useState<BoardModel | null>(null);
  const [sourceState, setSourceState] = useState<BoardViewState>("loading");
  const [invalidEventCount, setInvalidEventCount] = useState(0);
  const [streamFault, setStreamFault] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const lastSummaryAt = useRef<number | null>(null);
  const traceHandler = useRef<(trace: PipelineTrace) => void>(() => undefined);

  const setTraceHandler = useCallback((handler: (trace: PipelineTrace) => void): void => {
    traceHandler.current = handler;
  }, []);

  useEffect(() => {
    setSourceState("loading");
    setModel(null);
    lastSummaryAt.current = null;
    setStreamFault(false);
    setReconnecting(false);

    let disposed = false;

    const unsubscribe = source.subscribe(
      (rawSummary) => {
        if (disposed) {
          return;
        }
        const parsed = parsePipelineCycleSummary(rawSummary);
        if (!parsed) {
          setInvalidEventCount((count) => {
            const next = count + 1;
            if (next >= INVALID_EVENT_ERROR_THRESHOLD) {
              setSourceState("error");
            }
            return next;
          });
          return;
        }
        lastSummaryAt.current = Date.now();
        setModel(foldSummary(parsed));
        setSourceState(isSummaryEmpty(parsed) ? "empty" : "ready");
      },
      (rawTrace) => {
        if (disposed) {
          return;
        }
        const parsed = parsePipelineTrace(rawTrace);
        if (!parsed) {
          setInvalidEventCount((count) => count + 1);
          return;
        }
        traceHandler.current(parsed);
      },
      {
        onStreamError: () => {
          if (!disposed) {
            setStreamFault(true);
            setReconnecting(true);
          }
        },
        onStreamOpen: () => {
          if (!disposed) {
            setReconnecting(false);
            setStreamFault(false);
          }
        },
      },
    );

    const staleTimer = window.setInterval(() => {
      if (disposed) {
        return;
      }
      const last = lastSummaryAt.current;
      if (last !== null && Date.now() - last > STALE_AFTER_MS) {
        setSourceState((previous) =>
          previous === "loading" || previous === "error" ? previous : "stale",
        );
      }
    }, 500);

    return () => {
      disposed = true;
      unsubscribe();
      window.clearInterval(staleTimer);
    };
  }, [source]);

  let viewState: BoardViewState = sourceState;
  if (reconnecting && sourceState === "loading") {
    viewState = "reconnecting";
  } else if (streamFault && sourceState !== "loading" && sourceState !== "error") {
    viewState = "stream_error";
  } else if (
    staleFlag &&
    sourceState !== "loading" &&
    sourceState !== "error" &&
    sourceState !== "stream_error" &&
    sourceState !== "reconnecting"
  ) {
    viewState = "stale";
  }

  return { viewState, model, invalidEventCount, setTraceHandler };
}
