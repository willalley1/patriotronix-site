import { allRows } from "./db";
import type { CartLine, ShippingRateRow } from "./types";

export function cartWeightG(lines: CartLine[]): number {
  return lines.reduce((total, line) => total + line.weight_g * line.qty, 0);
}

export async function shippingRatesForWeight(
  db: D1Database,
  weightG: number,
): Promise<ShippingRateRow[]> {
  return allRows<ShippingRateRow>(
    db
      .prepare(
        `SELECT * FROM shipping_rates
         WHERE active = 1 AND min_weight_g <= ? AND max_weight_g >= ?
         ORDER BY sort, rate_cents`,
      )
      .bind(weightG, weightG),
  );
}
