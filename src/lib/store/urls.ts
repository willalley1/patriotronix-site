const STORE_ORIGIN = "https://store.patriotronix.com";

/**
 * Canonical public URL for an internal /store path. src/proxy.ts serves the
 * /store tree at the root of the store host and 301s patriotronix.com/store/**
 * there, so a canonical on the apex would point at a redirect
 * (docs/store-departments.md §3.4).
 */
export function storeUrl(path: string): string {
  return `${STORE_ORIGIN}${path.replace(/^\/store(?=\/|$)/, "") || "/"}`;
}
