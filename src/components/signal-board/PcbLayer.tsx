import { useMemo } from "react";

import type { BoardGeometry } from "./layoutGeometry";
import type { ChipModel, RejectSparkModel, VenueBusModel } from "./types";
import styles from "./board.module.css";

type PcbLayerProps = {
  width: number;
  height: number;
  geometry: BoardGeometry;
  chips: ChipModel[];
  venues: VenueBusModel[];
  sparks: RejectSparkModel[];
  reducedMotion: boolean;
};

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function GateChip({
  chip,
  x,
  y,
  width,
  height,
}: {
  chip: ChipModel;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const reason = chip.topRejectReasons[0];
  const rate = `${Math.round(Number(chip.pass_rate_pct))}%`;

  return (
    <g
      transform={`translate(${x}, ${y})`}
      role="group"
      aria-label={`${chip.gate_id}: ${chip.pass_rate_pct} percent pass, ${chip.reject_count} rejected`}
    >
      <title>{chip.gate_id}</title>
      <rect className={styles.chipBody} width={width} height={height} rx={2} />
      <text className={styles.chipLabel} x={7} y={16}>
        {clip(chip.label, 12)}
      </text>
      <text className={styles.chipRate} x={width - 7} y={16} textAnchor="end">
        {rate}
      </text>
      <text className={styles.chipCounts} x={7} y={30}>
        P {chip.pass_count} · R {chip.reject_count}
      </text>
      {reason ? (
        <text className={styles.chipReason} x={7} y={42}>
          {clip(reason.code, 15)}
        </text>
      ) : (
        <text className={styles.chipMeta} x={7} y={42}>
          N {chip.pending_count}
        </text>
      )}
    </g>
  );
}

function VenueBusChip({
  bus,
  x,
  y,
  width,
  height,
}: {
  bus: VenueBusModel;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      role="group"
      aria-label={`${bus.venue_id}: ${bus.scanned_count} scanned, ${bus.ignored_count} ignored`}
    >
      <rect className={styles.busPort} width={width} height={height} rx={2} />
      <text className={styles.busId} x={width / 2} y={14} textAnchor="middle">
        {bus.venue_id}
      </text>
      <text className={styles.busCounts} x={width / 2} y={27} textAnchor="middle">
        {bus.scanned_count} scanned
      </text>
      <text className={styles.busIgnored} x={width / 2} y={38} textAnchor="middle">
        ignored {bus.ignored_count}
      </text>
    </g>
  );
}

function RejectSpark({
  x,
  y,
  reasonTag,
  reducedMotion,
}: {
  x: number;
  y: number;
  reasonTag: string;
  reducedMotion: boolean;
}) {
  return (
    <g
      className={`${styles.spark} ${reducedMotion ? styles.sparkStatic : ""}`}
      transform={`translate(${x}, ${y})`}
      role="img"
      aria-label={`Reject: ${reasonTag}`}
    >
      <circle className={styles.sparkBurst} r={5} />
    </g>
  );
}

/** The static board: substrate, copper traces, gate chips and venue ports. */
export function PcbLayer({
  width,
  height,
  geometry,
  chips,
  venues,
  sparks,
  reducedMotion,
}: PcbLayerProps) {
  const chipById = useMemo(() => new Map(chips.map((chip) => [chip.gate_id, chip])), [chips]);
  const venueById = useMemo(() => new Map(venues.map((venue) => [venue.venue_id, venue])), [venues]);

  return (
    <svg
      className={styles.svg}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Illustrative pipeline signal board"
    >
      <rect className={styles.substrate} width={width} height={height} />
      {Array.from(geometry.paths.entries()).map(([key, points]) => {
        const d = points
          .map((point, index) => `${index === 0 ? "M" : "L"} ${point[0]} ${point[1]}`)
          .join(" ");
        return <path key={key} className={styles.trace} d={d} />;
      })}

      {geometry.venues.map((rect) => {
        const bus = venueById.get(rect.venue_id);
        return bus ? (
          <VenueBusChip
            key={rect.venue_id}
            bus={bus}
            x={rect.x}
            y={rect.y}
            width={rect.w}
            height={rect.h}
          />
        ) : null;
      })}

      {geometry.chips.map((rect) => {
        const chip = chipById.get(rect.gate_id);
        return chip ? (
          <GateChip
            key={rect.gate_id}
            chip={chip}
            x={rect.x}
            y={rect.y}
            width={rect.w}
            height={rect.h}
          />
        ) : null;
      })}

      {sparks.map((spark) => {
        const rect = geometry.chips.find((chip) => chip.gate_id === spark.gate_id);
        return rect ? (
          <RejectSpark
            key={spark.id}
            x={rect.x + rect.w - 8}
            y={rect.y + rect.h / 2}
            reasonTag={spark.reasonTag}
            reducedMotion={reducedMotion}
          />
        ) : null;
      })}
    </svg>
  );
}
