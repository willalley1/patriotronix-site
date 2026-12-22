/**
 * Counsel-approved indexing gate for /legal/** and /meridian.
 *
 * Default: OFF — those pages render `noindex` robots metadata and stay out of
 * the sitemap, exactly as shipped. Set `NEXT_PUBLIC_LEGAL_INDEXED=on` in the
 * build environment **only after** counsel sign-off is recorded in
 * `docs/launch/legal-signoff-record.md` (see `docs/launch/3-legal-and-indexing.md`),
 * then rebuild and redeploy. `NEXT_PUBLIC_*` values are inlined at build time,
 * so flipping this always requires a rebuild — by design.
 */
export function counselApprovedIndexing(): boolean {
  return process.env.NEXT_PUBLIC_LEGAL_INDEXED === "on";
}

/** Robots metadata for counsel-gated pages: noindex until sign-off, indexable after. */
export function legalRobots(): { index: boolean; follow: boolean } {
  return counselApprovedIndexing()
    ? { index: true, follow: true }
    : { index: false, follow: true };
}

/** Apex routes that join the sitemap only under the same gate as `legalRobots()`. */
export const COUNSEL_GATED_ROUTES = [
  "/meridian",
  "/legal",
  "/legal/privacy",
  "/legal/terms",
  "/legal/store",
  "/legal/accessibility",
  "/legal/meridian",
  "/legal/claims",
] as const;
