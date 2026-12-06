import type { PipelineTrace } from "./schemas";

export type BoardColors = {
  substrate: string;
  mask: string;
  rule: string;
  copper: string;
  copperDim: string;
  signal: string;
  reject: string;
  silk: string;
  muted: string;
  gold: string;
  chipSub: string;
  staleBg: string;
  staleFg: string;
};

function readVar(root: HTMLElement, name: string): string {
  return getComputedStyle(root).getPropertyValue(name).trim();
}

/** Read the contract tokens once; never a raw hex in a component. */
export function readBoardColors(root: HTMLElement = document.documentElement): BoardColors {
  return {
    substrate: readVar(root, "--color-substrate"),
    mask: readVar(root, "--color-mask"),
    rule: readVar(root, "--color-rule"),
    copper: readVar(root, "--color-copper"),
    copperDim: readVar(root, "--color-copper-dim"),
    signal: readVar(root, "--color-signal"),
    reject: readVar(root, "--color-reject"),
    silk: readVar(root, "--color-silk"),
    muted: readVar(root, "--color-muted"),
    gold: readVar(root, "--color-gold"),
    chipSub: readVar(root, "--color-chip-sub"),
    staleBg: readVar(root, "--color-stale-bg"),
    staleFg: readVar(root, "--color-stale-fg"),
  };
}

/** A masked input means the reason itself is not public, so only the gate id is shown. */
export function reasonTagForTrace(
  reason: string | undefined,
  gateId: string,
  inputs: PipelineTrace["inputs"],
): string {
  const masked = inputs.some((input) => input.masked_public === true);
  if (masked) {
    return gateId;
  }
  if (gateId.startsWith("risk.")) {
    return gateId.slice("risk.".length);
  }
  return reason ?? gateId;
}
