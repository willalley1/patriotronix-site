"use client";

import { useEffect, useRef } from "react";

import type { BoardColors } from "./colors";
import type { BoardGeometry } from "./layoutGeometry";
import { layoutBoard, pointOnPolyline } from "./layoutGeometry";
import type { PooledPulse } from "./sampling";
import styles from "./board.module.css";
import type { ChipModel, VenueBusModel } from "./types";

type PulseLayerProps = {
  width: number;
  height: number;
  mode: "mainboard" | "riser";
  chips: ChipModel[];
  venues: VenueBusModel[];
  pulsesRef: React.RefObject<PooledPulse[]>;
  reducedMotion: boolean;
  colors: BoardColors;
  /** False when the board is scrolled off-screen: the loop stops entirely. */
  active: boolean;
};

/** One canvas layer for the travelling pulses; no React render per trace. */
export function PulseLayer({
  width,
  height,
  mode,
  chips,
  venues,
  pulsesRef,
  reducedMotion,
  colors,
  active,
}: PulseLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const geometryRef = useRef<BoardGeometry | null>(null);

  useEffect(() => {
    geometryRef.current = layoutBoard(mode, width, height, chips, venues);
  }, [mode, width, height, chips, venues]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) {
      return undefined;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return undefined;
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const draw = (): void => {
      context.clearRect(0, 0, width, height);
      const geometry = geometryRef.current;
      if (!geometry) {
        return;
      }

      for (const pulse of pulsesRef.current) {
        const chip = geometry.chips.find((rect) => rect.gate_id === pulse.trace.gate_id);
        if (!chip) {
          continue;
        }
        const points = geometry.paths.get(`${pulse.trace.venue_id}->${chip.index}`);
        if (!points || points.length === 0) {
          continue;
        }
        const [x, y] = pointOnPolyline(points, Math.min(1, pulse.progress));
        context.beginPath();
        context.fillStyle = pulse.trace.outcome === "reject" ? colors.reject : colors.signal;
        context.arc(x, y, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    };

    draw();

    if (reducedMotion) {
      const timer = window.setInterval(draw, 500);
      return () => {
        window.clearInterval(timer);
      };
    }

    let frame = 0;
    const loop = (): void => {
      draw();
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [active, width, height, pulsesRef, reducedMotion, colors]);

  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />;
}
