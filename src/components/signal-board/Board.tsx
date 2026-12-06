import { useMemo } from "react";

import type { BoardColors } from "./colors";
import styles from "./board.module.css";
import { layoutBoard } from "./layoutGeometry";
import { PcbLayer } from "./PcbLayer";
import { PulseLayer } from "./PulseLayer";
import type { PooledPulse } from "./sampling";
import type { BoardModel, RejectSparkModel } from "./types";

export type BoardProps = {
  mode: "mainboard" | "riser";
  model: BoardModel;
  width: number;
  height: number;
  pulsesRef: React.RefObject<PooledPulse[]>;
  sparks: RejectSparkModel[];
  reducedMotion: boolean;
  colors: BoardColors;
  active: boolean;
};

/**
 * Mainboard on desktop, Riser on mobile: the same model, two sets of coordinates
 * (plan §7.3). Geometry is memoised so a pulse never relayouts the board.
 */
export function Board({
  mode,
  model,
  width,
  height,
  pulsesRef,
  sparks,
  reducedMotion,
  colors,
  active,
}: BoardProps) {
  const geometry = useMemo(
    () => layoutBoard(mode, width, height, model.chips, model.venues),
    [mode, width, height, model.chips, model.venues],
  );

  return (
    <div className={styles.boardFrame} style={{ width: "100%", maxWidth: width, height }}>
      <PcbLayer
        width={width}
        height={height}
        geometry={geometry}
        chips={model.chips}
        venues={model.venues}
        sparks={sparks}
        reducedMotion={reducedMotion}
      />
      <PulseLayer
        width={width}
        height={height}
        mode={mode}
        chips={model.chips}
        venues={model.venues}
        pulsesRef={pulsesRef}
        reducedMotion={reducedMotion}
        colors={colors}
        active={active}
      />
    </div>
  );
}
