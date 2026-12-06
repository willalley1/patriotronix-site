import type { PipelineCycleSummary, PipelineTrace } from "./schemas";
import type { SignalBoardSource } from "./types";

export type FixtureTick = {
  summary: PipelineCycleSummary;
  traces: PipelineTrace[];
  label?: string;
};

export type FixtureSourceOptions = {
  ticks: FixtureTick[];
  intervalMs?: number;
  label?: string;
};

/**
 * Labelled fixture replay for the public demo. Not production data: it never reads a
 * venue, the control plane, or Meridian's public record cache.
 */
export function createFixtureSource(
  options: FixtureSourceOptions,
): SignalBoardSource & { mockLabel: string } {
  const intervalMs = options.intervalMs ?? 1_900;
  const mockLabel = options.label ?? "MOCK";

  return {
    mockLabel,
    subscribe(onSummary, onTrace) {
      let index = 0;

      const pushTick = (): void => {
        const tick = options.ticks[index % options.ticks.length];
        index += 1;
        if (!tick) {
          return;
        }
        onSummary(tick.summary);
        for (const trace of tick.traces) {
          onTrace(trace);
        }
      };

      const timer = window.setInterval(pushTick, intervalMs);
      const bootstrap = window.setTimeout(pushTick, 0);

      return () => {
        window.clearInterval(timer);
        window.clearTimeout(bootstrap);
      };
    },
  };
}
