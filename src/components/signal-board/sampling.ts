import type { PipelineTrace } from "./schemas";
import type { RejectSparkModel } from "./types";

export const DESKTOP_PULSE_CAP = 20;
export const MOBILE_PULSE_CAP = 10;

/** How long a reject spark stays on the board. */
const SPARK_TTL_MS = 1_500;
/** The spark overlay re-renders at most this often, so trace bursts never drive React renders. */
export const SPARK_FLUSH_INTERVAL_MS = 1_000;
/** Most sparks shown at once. */
const SPARK_MAX = 8;

export type PooledPulse = {
  trace: PipelineTrace;
  progress: number;
};

const pool: PooledPulse[] = [];

function acquirePulse(trace: PipelineTrace): PooledPulse {
  const existing = pool.pop();
  if (existing) {
    existing.trace = trace;
    existing.progress = 0;
    return existing;
  }
  return { trace, progress: 0 };
}

function releasePulse(pulse: PooledPulse): void {
  if (pool.length < 64) {
    pool.push(pulse);
  }
}

/** Label for the engine's own sampling rate (pipeline.v1 `trace_sample_every_count`). */
export function samplingLabel(traceSampleEveryCount: number): string {
  if (traceSampleEveryCount <= 1) {
    return "showing every trace";
  }
  return `showing 1 in ${String(traceSampleEveryCount)}`;
}

/**
 * Holds the pulses being animated. Every trace received becomes a pulse: the engine already
 * sampled them, so the UI never samples again.
 */
export class PulseSampler {
  private readonly cap: number;
  readonly active: PooledPulse[] = [];

  constructor(cap: number) {
    this.cap = Math.max(1, cap);
  }

  ingest(trace: PipelineTrace): void {
    while (this.active.length >= this.cap) {
      const dropped = this.active.shift();
      if (dropped) {
        releasePulse(dropped);
      }
    }
    this.active.push(acquirePulse(trace));
  }

  /**
   * Moves pulses along their traces. With reduced motion a pulse jumps to its chip on the next
   * step and is removed on the step after, so it shows for about one step.
   */
  advance(deltaSeconds: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      if (deltaSeconds <= 0) {
        return;
      }
      this.retireWhile((pulse) => pulse.progress >= 1);
      for (const pulse of this.active) {
        pulse.progress = 1;
      }
      return;
    }
    for (const pulse of this.active) {
      pulse.progress += deltaSeconds * 0.85;
    }
    this.retireWhile((pulse) => pulse.progress > 1.15);
  }

  clear(): void {
    while (this.active.length > 0) {
      const pulse = this.active.pop();
      if (pulse) {
        releasePulse(pulse);
      }
    }
  }

  private retireWhile(done: (pulse: PooledPulse) => boolean): void {
    while (this.active.length > 0) {
      const head = this.active[0];
      if (!head || !done(head)) {
        break;
      }
      const removed = this.active.shift();
      if (removed) {
        releasePulse(removed);
      }
    }
  }
}

/** Reject sparks kept outside React state with a time-to-live. */
export class SparkBuffer {
  private items: { spark: RejectSparkModel; expiresAtMs: number }[] = [];

  push(spark: RejectSparkModel, nowMs: number): void {
    this.items.unshift({ spark, expiresAtMs: nowMs + SPARK_TTL_MS });
    if (this.items.length > SPARK_MAX) {
      this.items.length = SPARK_MAX;
    }
  }

  snapshot(nowMs: number): RejectSparkModel[] {
    this.items = this.items.filter((item) => item.expiresAtMs > nowMs);
    return this.items.map((item) => item.spark);
  }

  clear(): void {
    this.items = [];
  }
}

export function sameSparks(a: readonly RejectSparkModel[], b: readonly RejectSparkModel[]): boolean {
  return a.length === b.length && a.every((spark, index) => spark.id === b[index]?.id);
}
