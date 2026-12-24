/** Small display helpers for admin pages. Pure formatting only, no I/O. */

export function formatDateTime(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(ms));
}

export function formatDateOnly(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(ms));
}

/** Shorten an id for table display while keeping the full value in the link title. */
export function shortId(id: string, chars = 8): string {
  return id.length > chars ? `${id.slice(0, chars)}…` : id;
}
