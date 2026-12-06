"use client";

import { useEffect, useState, type RefObject } from "react";

import { readBoardColors, type BoardColors } from "./colors";

export type LayoutMode = "mainboard" | "riser";

// Matches the nav breakpoint: below this the mainboard's 1040-unit labels shrink past
// legibility, so tablets get the riser too.
const MAINBOARD_MIN_PX = 900;
const MAINBOARD = { maxWidth: 1040, height: 404 };
const RISER = { maxWidth: 375, height: 640 };
const SIDE_GUTTER_PX = 16;
const MIN_WIDTH_PX = 288;

type FrameSize = { width: number; height: number };

function sizeForLayout(layout: LayoutMode, containerWidth: number): FrameSize {
  const spec = layout === "mainboard" ? MAINBOARD : RISER;
  const inner = Math.max(0, containerWidth - SIDE_GUTTER_PX * 2);
  const width = Math.min(spec.maxWidth, Math.max(MIN_WIDTH_PX, inner));
  return { width, height: Math.round((width * spec.height) / spec.maxWidth) };
}

export function useLayoutMode(): LayoutMode {
  const [mode, setMode] = useState<LayoutMode>("mainboard");

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return undefined;
    }
    const query = window.matchMedia(`(min-width: ${MAINBOARD_MIN_PX}px)`);
    const onChange = (): void => {
      setMode(query.matches ? "mainboard" : "riser");
    };
    onChange();
    query.addEventListener("change", onChange);
    // Some embedded browsers resize the viewport without dispatching the media-query event.
    window.addEventListener("resize", onChange);
    return () => {
      query.removeEventListener("change", onChange);
      window.removeEventListener("resize", onChange);
    };
  }, []);

  return mode;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return undefined;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (): void => {
      setReduced(query.matches);
    };
    onChange();
    query.addEventListener("change", onChange);
    return () => {
      query.removeEventListener("change", onChange);
    };
  }, []);

  return reduced;
}

/** Scale the board frame to its container so 320px viewports do not scroll sideways. */
export function useFrameSize(
  layout: LayoutMode,
  containerRef: RefObject<HTMLElement | null>,
  rows = 9,
): FrameSize {
  const spec = layout === "mainboard" ? MAINBOARD : RISER;
  const [size, setSize] = useState<FrameSize>({ width: spec.maxWidth, height: spec.height });

  useEffect(() => {
    const node = containerRef.current;
    if (!node) {
      return undefined;
    }

    const measure = (): void => {
      const width = node.clientWidth > 0 ? node.clientWidth : spec.maxWidth + SIDE_GUTTER_PX * 2;
      const next = sizeForLayout(layout, width);
      if (layout === "riser") {
        // The riser stacks rows, so its height must fit them even when the frame is
        // narrower than the 375px design width; the last 44px is the overlay band.
        const needed = 72 + Math.max(rows, 1) * 58 + 44;
        setSize({ width: next.width, height: Math.max(next.height, needed) });
        return;
      }
      setSize(next);
    };

    measure();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [layout, containerRef, spec.maxWidth, rows]);

  return size;
}

const EMPTY_COLORS: BoardColors = {
  substrate: "",
  mask: "",
  rule: "",
  copper: "",
  copperDim: "",
  signal: "",
  reject: "",
  silk: "",
  muted: "",
  gold: "",
  chipSub: "",
  staleBg: "",
  staleFg: "",
};

/**
 * Read the token colours once and on theme changes, so the pulse canvas never calls
 * getComputedStyle inside its animation loop.
 */
export function useBoardColors(): BoardColors {
  const [colors, setColors] = useState<BoardColors>(EMPTY_COLORS);

  useEffect(() => {
    const root = document.documentElement;
    const refresh = (): void => {
      setColors(readBoardColors(root));
    };
    refresh();

    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", refresh);
    const observer = new MutationObserver(refresh);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });

    return () => {
      query.removeEventListener("change", refresh);
      observer.disconnect();
    };
  }, []);

  return colors;
}

/** True while the element is near the viewport, so the board can pause when scrolled away. */
export function useInView(ref: RefObject<HTMLElement | null>, rootMargin = "200px"): boolean {
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [ref, rootMargin]);

  return inView;
}
