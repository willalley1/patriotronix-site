/**
 * Money is integer cents everywhere. These helpers never use floats for
 * arithmetic: parsing works on the decimal string, formatting is display only.
 */

export function formatCents(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

/** Parse a price typed as dollars ("12", "12.3", "12.34") into integer cents. */
export function parsePriceToCents(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return null;
  }
  const [whole = "0", fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Cents as a plain dollar input value, e.g. 1234 -> "12.34". */
export function centsToInput(cents: number): string {
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export function percentOff(subtotalCents: number, percent: number): number {
  const clamped = Math.min(Math.max(percent, 0), 100);
  return Math.round((subtotalCents * clamped) / 100);
}
