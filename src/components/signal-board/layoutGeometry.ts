import type { ChipModel, VenueBusModel } from "./types";

type ChipRect = {
  gate_id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  index: number;
};

type VenueRect = {
  venue_id: VenueBusModel["venue_id"];
  x: number;
  y: number;
  w: number;
  h: number;
};

export type LayoutMode = "mainboard" | "riser";

export type BoardGeometry = {
  width: number;
  height: number;
  chips: ChipRect[];
  venues: VenueRect[];
  paths: Map<string, [number, number][]>;
};

export function layoutBoard(
  mode: LayoutMode,
  width: number,
  height: number,
  chips: ChipModel[],
  venues: VenueBusModel[],
): BoardGeometry {
  const chipRects: ChipRect[] = [];
  const venueRects: VenueRect[] = [];
  const paths = new Map<string, [number, number][]>();

  if (mode === "mainboard") {
    const margin = 24;
    const count = Math.max(chips.length, 1);
    const chipW = Math.min(112, (width - margin * 2 - (count - 1) * 8) / count);
    const chipH = 48;
    // Centre the bus + chip band in the frame rather than leaving the lower half empty.
    const y = height * 0.55;

    chips.forEach((chip, index) => {
      chipRects.push({
        gate_id: chip.gate_id,
        x: margin + index * (chipW + 8),
        y,
        w: chipW,
        h: chipH,
        index,
      });
    });

    const busY = y - 84;
    const busW = 64;
    const busCount = Math.max(venues.length, 1);
    const gap = busCount > 1 ? (width - margin * 2 - busW * busCount) / (busCount - 1) : 0;

    venues.forEach((venue, index) => {
      const x = margin + index * (busW + gap);
      venueRects.push({ venue_id: venue.venue_id, x, y: busY, w: busW, h: 42 });
      const first = chipRects[0];
      if (first) {
        // Distinct from the gate keys below, which are keyed by chip index.
        paths.set(`${venue.venue_id}->bus`, [
          [x + busW / 2, busY + 42],
          [x + busW / 2, busY + 55],
          [first.x + first.w / 2, first.y],
        ]);
      }

      chipRects.forEach((chip, chipIndex) => {
        const next = chipRects[chipIndex + 1];
        const segment: [number, number][] = next
          ? [
              [chip.x + chip.w, chip.y + chip.h / 2],
              [next.x, next.y + next.h / 2],
            ]
          : [
              [chip.x + chip.w / 2, chip.y + chip.h],
              [chip.x + chip.w / 2, chip.y + chip.h + 10],
            ];
        paths.set(`${venue.venue_id}->${chip.index}`, segment);
      });
    });
  } else {
    const margin = 12;
    const chipH = 52;
    const chipW = width - margin * 2;

    chips.forEach((chip, index) => {
      chipRects.push({
        gate_id: chip.gate_id,
        x: margin,
        y: margin + 60 + index * (chipH + 6),
        w: chipW,
        h: chipH,
        index,
      });
    });

    const busH = 42;
    const busCount = Math.max(venues.length, 1);
    const busW = chipW / busCount;

    venues.forEach((venue, index) => {
      const x = margin + index * busW;
      venueRects.push({ venue_id: venue.venue_id, x, y: margin, w: busW - 4, h: busH });

      const first = chipRects[0];
      if (first) {
        paths.set(`${venue.venue_id}->bus`, [
          [x + (busW - 4) / 2, margin + busH],
          [first.x + first.w / 2, first.y],
        ]);
      }

      chipRects.forEach((chip, chipIndex) => {
        const next = chipRects[chipIndex + 1];
        const segment: [number, number][] = next
          ? [
              [chip.x + chip.w / 2, chip.y + chip.h],
              [next.x + next.w / 2, next.y],
            ]
          : [
              [chip.x + chip.w / 2, chip.y + chip.h],
              [chip.x + chip.w / 2, chip.y + chip.h + 10],
            ];
        paths.set(`${venue.venue_id}->${chip.index}`, segment);
      });
    });
  }

  return { width, height, chips: chipRects, venues: venueRects, paths };
}

export function pointOnPolyline(pts: [number, number][], t: number): [number, number] {
  if (pts.length === 0) {
    return [0, 0];
  }
  const clamped = Math.max(0, Math.min(1, t));
  const totalSegments = pts.length - 1;
  if (totalSegments <= 0) {
    return pts[0] ?? [0, 0];
  }
  const pos = clamped * totalSegments;
  const index = Math.min(totalSegments - 1, Math.floor(pos));
  const fraction = pos - index;
  const a = pts[index];
  const b = pts[index + 1];
  if (!a || !b) {
    return pts[0] ?? [0, 0];
  }
  return [a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction];
}
