"use client";

import { useEffect, useMemo, useState } from "react";

import { createFixtureSource } from "./signal-board/FixtureSource";
import { fixtureTicks } from "./signal-board/fixtures";
import { SignalBoard } from "./signal-board/SignalBoard";

/**
 * The marketing demo. Replays recorded-shape fixtures on a loop and periodically
 * shows the stale state on purpose, so visitors can see how the board behaves when
 * data stops (plan §7.3). It never talks to a venue or to Meridian's API.
 */
export function MeridianBoard() {
  const source = useMemo(
    () => createFixtureSource({ ticks: fixtureTicks, intervalMs: 1_900, label: "FIXTURE" }),
    [],
  );
  const [stale, setStale] = useState(false);

  useEffect(() => {
    const enter = window.setInterval(() => setStale(true), 24_000);
    return () => {
      window.clearInterval(enter);
    };
  }, []);

  useEffect(() => {
    if (!stale) {
      return undefined;
    }
    const leave = window.setTimeout(() => setStale(false), 4_000);
    return () => {
      window.clearTimeout(leave);
    };
  }, [stale]);

  return <SignalBoard source={source} stale={stale} />;
}
