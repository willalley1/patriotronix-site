import type { Page } from "./pages";

/**
 * Counsel-approved indexing gate for /legal/**. /meridian left it on 2026-12-22,
 * when the owner chose to list that page ahead of counsel's review.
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

/** Whether search engines may list a page, from its setting in `src/lib/pages.ts`. */
export function isIndexed(page: { indexed: Page["indexed"] }): boolean {
  return page.indexed === "after-counsel" ? counselApprovedIndexing() : page.indexed;
}
