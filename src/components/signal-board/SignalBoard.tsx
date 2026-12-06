"use client";

import { useEffect, useRef, useState } from "react";

import styles from "./board.module.css";
import { Board } from "./Board";
import { reasonTagForTrace } from "./colors";
import {
  DESKTOP_PULSE_CAP,
  MOBILE_PULSE_CAP,
  PulseSampler,
  SPARK_FLUSH_INTERVAL_MS,
  SparkBuffer,
  sameSparks,
  type PooledPulse,
} from "./sampling";
import type { PipelineTrace } from "./schemas";
import type { RejectSparkModel, SignalBoardSource } from "./types";
import { useBoardColors, useFrameSize, useInView, useLayoutMode, useReducedMotion } from "./hooks";
import { useBoardModel } from "./useBoardModel";

export type SignalBoardProps = {
  source: SignalBoardSource;
  /** Demonstration-only stale state (plan §7.3: the board must show what stale looks like). */
  stale?: boolean;
};

const STATE_COPY = {
  loading: "Waiting for the first pipeline cycle summary.",
  empty: "No instruments scanned this cycle.",
  error: "Too many invalid pipeline events were dropped.",
  stale: "Board data is stale.",
  stream_error: "Lost the event stream. Reconnecting — data on screen may be outdated.",
  reconnecting: "Reconnecting to the event stream.",
} as const;

export function SignalBoard({ source, stale = false }: SignalBoardProps) {
  const layout = useLayoutMode();
  const reducedMotion = useReducedMotion();
  const colors = useBoardColors();
  const { viewState, model, invalidEventCount, setTraceHandler } = useBoardModel({
    source,
    staleFlag: stale,
  });

  const boardRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boardRef);
  const cap = layout === "mainboard" ? DESKTOP_PULSE_CAP : MOBILE_PULSE_CAP;
  const samplerRef = useRef<PulseSampler | null>(null);
  const pulsesRef = useRef<PooledPulse[]>([]);
  const frameSize = useFrameSize(layout, boardRef, model?.chips.length ?? 9);
  const [sparks, setSparks] = useState<RejectSparkModel[]>([]);
  const [droppedUnknownGates, setDroppedUnknownGates] = useState(0);
  const modelRef = useRef(model);
  const knownGatesRef = useRef<ReadonlySet<string>>(new Set());
  const droppedRef = useRef(0);

  useEffect(() => {
    modelRef.current = model;
    knownGatesRef.current = new Set(model?.chips.map((chip) => chip.gate_id) ?? []);
    if (model) {
      setDroppedUnknownGates(droppedRef.current);
      droppedRef.current = 0;
    }
  }, [model]);

  useEffect(() => {
    const sampler = new PulseSampler(cap);
    samplerRef.current = sampler;
    pulsesRef.current = sampler.active;
    return () => {
      sampler.clear();
    };
  }, [cap]);

  useEffect(() => {
    const buffer = new SparkBuffer();
    let nextSparkId = 0;
    let timer: number | null = null;
    let lastFlush = Number.NEGATIVE_INFINITY;

    const flush = (): void => {
      timer = null;
      const now = Date.now();
      lastFlush = now;
      const next = buffer.snapshot(now);
      setSparks((previous) => (sameSparks(previous, next) ? previous : next));
      if (next.length > 0) {
        schedule();
      }
    };

    const schedule = (): void => {
      if (timer !== null) {
        return;
      }
      timer = window.setTimeout(flush, Math.max(0, lastFlush + SPARK_FLUSH_INTERVAL_MS - Date.now()));
    };

    setTraceHandler((trace: PipelineTrace) => {
      if (!modelRef.current) {
        return;
      }
      if (!knownGatesRef.current.has(trace.gate_id)) {
        droppedRef.current += 1;
        return;
      }
      samplerRef.current?.ingest(trace);
      if (trace.outcome !== "reject") {
        return;
      }
      nextSparkId += 1;
      buffer.push(
        {
          id: nextSparkId,
          gate_id: trace.gate_id,
          instrument_id: trace.instrument_id,
          reasonTag: reasonTagForTrace(trace.reason, trace.gate_id, trace.inputs),
          ts_ns: trace.stage_ts_ns,
        },
        Date.now(),
      );
      schedule();
    });

    return () => {
      setTraceHandler(() => undefined);
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      buffer.clear();
    };
  }, [setTraceHandler]);

  useEffect(() => {
    if (reducedMotion) {
      return undefined;
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number): void => {
      const delta = (now - last) / 1000;
      last = now;
      samplerRef.current?.advance(delta, false);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!reducedMotion) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      samplerRef.current?.advance(1, true);
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [reducedMotion]);

  const dimmed = viewState === "stale" || viewState === "stream_error" || viewState === "reconnecting";
  const bannerMessage = viewState === "ready" ? null : STATE_COPY[viewState];

  return (
    <section className={styles.root} aria-label="Illustrative Meridian signal board">
      {bannerMessage ? (
        <div className={styles.banner} role="status" aria-live="polite">
          <span className={styles.bannerLabel}>{viewState.toUpperCase()}</span>
          <span className={styles.bannerText}>{bannerMessage}</span>
          {invalidEventCount > 0 ? (
            <span className={styles.bannerInvalid}>dropped events: {invalidEventCount}</span>
          ) : null}
        </div>
      ) : null}

      <div ref={boardRef} className={styles.boardWrap}>
        <div className={styles.column} style={{ maxWidth: frameSize.width }}>
          <div className={styles.hud}>
            <span className={styles.hudLabel}>pipeline scan</span>
            <span className={styles.hudMono}>{model?.scan_id ?? "—"}</span>
            <span className={styles.hudLabel}>{model?.samplingLabel ?? "waiting"}</span>
            <span className={styles.hudMono}>{model ? `${model.cycle_latency_ms} ms` : "—"}</span>
            {droppedUnknownGates > 0 ? (
              <span className={styles.hudMono} title="Traces whose gate is not in the cycle summary">
                unknown gates dropped {droppedUnknownGates}
              </span>
            ) : null}
          </div>

          <div className={styles.frameWrap}>
            {dimmed ? (
              <div className={styles.staleOverlay} role="status">
                <span className={styles.staleBadge}>STALE</span>
                <span className={styles.staleText}>Showing the last known cycle summary.</span>
              </div>
            ) : null}

            {model && viewState !== "error" ? (
              <div className={dimmed ? styles.dimmed : undefined}>
                <Board
                  mode={layout}
                  model={model}
                  width={frameSize.width}
                  height={frameSize.height}
                  pulsesRef={pulsesRef}
                  sparks={sparks}
                  reducedMotion={reducedMotion}
                  colors={colors}
                  active={inView}
                />
              </div>
            ) : (
              <div className={styles.placeholder} aria-hidden="true">
                <span>WAITING FOR FIRST CYCLE</span>
              </div>
            )}

            <span className={styles.overlay}>ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE</span>
          </div>
        </div>
      </div>
    </section>
  );
}
