import { allRows, firstRow } from "./db";

export type BundleComponent = {
  bundle_variant_id: string;
  component_variant_id: string;
  qty: number;
  component_stock: number;
  component_active: number;
};

export type ComponentInfo = {
  qty: number;
  stock: number;
  active: number;
};

/**
 * A bundle is available only while every component is active. Its count is the
 * smallest whole number of bundles the component stock can make.
 */
export function bundleAvailable(components: ReadonlyArray<ComponentInfo>): number {
  if (components.length === 0) {
    return 0;
  }
  let minimum = Number.POSITIVE_INFINITY;
  for (const component of components) {
    if (component.active !== 1) {
      return 0;
    }
    const canMake = Math.floor(Math.max(component.stock, 0) / component.qty);
    minimum = Math.min(minimum, canMake);
  }
  return Number.isFinite(minimum) ? Math.max(0, minimum) : 0;
}

/** Stock available to a cart after other carts' holds, never below zero. */
export function availableAfterOtherHolds(stock: number, reservedByOthers: number): number {
  return Math.max(0, stock - Math.max(0, reservedByOthers));
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

const D1_BIND_CHUNK = 80;

export async function getBundleComponentsMap(
  db: D1Database,
  bundleVariantIds: string[],
): Promise<Map<string, BundleComponent[]>> {
  const map = new Map<string, BundleComponent[]>();
  const ids = [...new Set(bundleVariantIds.filter(Boolean))];
  if (ids.length === 0) {
    return map;
  }
  for (let i = 0; i < ids.length; i += D1_BIND_CHUNK) {
    const chunk = ids.slice(i, i + D1_BIND_CHUNK);
    const rows = await allRows<BundleComponent>(
      db
        .prepare(
          `SELECT bi.bundle_variant_id, bi.component_variant_id, bi.qty,
                  v.stock AS component_stock, v.active AS component_active
           FROM bundle_items bi
           JOIN variants v ON v.id = bi.component_variant_id
           WHERE bi.bundle_variant_id IN (${placeholders(chunk.length)})`,
        )
        .bind(...chunk),
    );
    for (const row of rows) {
      const list = map.get(row.bundle_variant_id) ?? [];
      list.push(row);
      map.set(row.bundle_variant_id, list);
    }
  }
  return map;
}

export type AvailableVariant<T> = T & {
  available: number;
  is_bundle: boolean;
};

export async function attachAvailability<T extends { id: string; stock: number; active?: number }>(
  db: D1Database,
  variants: T[],
): Promise<AvailableVariant<T>[]> {
  if (variants.length === 0) {
    return [];
  }
  const map = await getBundleComponentsMap(
    db,
    variants.map((variant) => variant.id),
  );
  return variants.map((variant) => {
    const components = map.get(variant.id);
    if (components && components.length > 0) {
      return {
        ...variant,
        available: bundleAvailable(
          components.map((component) => ({
            qty: component.qty,
            stock: component.component_stock,
            active: component.component_active,
          })),
        ),
        is_bundle: true,
      };
    }
    return {
      ...variant,
      available:
        variant.active === 0 || variant.active === undefined
          ? variant.active === undefined
            ? Math.max(0, variant.stock)
            : 0
          : Math.max(0, variant.stock),
      is_bundle: false,
    };
  });
}

/**
 * Availability for a cart: other carts' live reservations are subtracted and
 * bundles are reduced to their component stock. The current cart's own hold
 * is excluded so a checkout resume is never blocked by itself.
 */
export async function cartAvailabilityMap(
  db: D1Database,
  variantIds: string[],
  excludeCartId: string | null,
): Promise<Map<string, { available: number; active: number; is_bundle: boolean; stock: number }>> {
  const ids = [...new Set(variantIds.filter(Boolean))];
  const map = new Map<
    string,
    { available: number; active: number; is_bundle: boolean; stock: number }
  >();
  if (ids.length === 0) {
    return map;
  }
  const now = Date.now();
  const variants = await allRows<{ id: string; stock: number; active: number; reserved: number }>(
    db
      .prepare(
        `SELECT v.id, v.stock, v.active,
                (SELECT COALESCE(SUM(r.qty), 0) FROM reservations r
                 WHERE r.variant_id = v.id AND r.expires_at > ? AND (? IS NULL OR r.cart_id <> ?)) AS reserved
         FROM variants v WHERE v.id IN (${placeholders(ids.length)})`,
      )
      .bind(now, excludeCartId, excludeCartId, ...ids),
  );
  const stockRows = new Map(variants.map((variant) => [variant.id, variant]));
  const componentsMap = await getBundleComponentsMap(db, ids);
  const componentIds = [
    ...new Set(
      [...componentsMap.values()].flat().map((component) => component.component_variant_id),
    ),
  ];
  const extraIds = componentIds.filter((id) => !stockRows.has(id));
  if (extraIds.length > 0) {
    const extra = await allRows<{ id: string; stock: number; active: number; reserved: number }>(
      db
        .prepare(
          `SELECT v.id, v.stock, v.active,
                  (SELECT COALESCE(SUM(r.qty), 0) FROM reservations r
                   WHERE r.variant_id = v.id AND r.expires_at > ? AND (? IS NULL OR r.cart_id <> ?)) AS reserved
           FROM variants v WHERE v.id IN (${placeholders(extraIds.length)})`,
        )
        .bind(now, excludeCartId, excludeCartId, ...extraIds),
    );
    for (const row of extra) {
      stockRows.set(row.id, row);
    }
  }

  for (const id of ids) {
    const variant = stockRows.get(id);
    if (!variant) {
      continue;
    }
    const components = componentsMap.get(id);
    if (components && components.length > 0) {
      const componentAvailability = components.map((component) => {
        const row = stockRows.get(component.component_variant_id);
        const available = row
          ? availableAfterOtherHolds(row.stock, row.reserved)
          : 0;
        return {
          qty: component.qty,
          stock: row ? available : 0,
          active: row ? row.active : 0,
        };
      });
      map.set(id, {
        available:
          variant.active === 1 ? bundleAvailable(componentAvailability) : 0,
        active: variant.active,
        is_bundle: true,
        stock: variant.stock,
      });
    } else {
      map.set(id, {
        available:
          variant.active === 1 ? availableAfterOtherHolds(variant.stock, variant.reserved) : 0,
        active: variant.active,
        is_bundle: false,
        stock: variant.stock,
      });
    }
  }
  return map;
}

export async function loadAvailabilityMap(
  db: D1Database,
  variantIds: string[],
): Promise<Map<string, { available: number; active: number; is_bundle: boolean; stock: number }>> {
  const ids = [...new Set(variantIds.filter(Boolean))];
  const map = new Map<string, { available: number; active: number; is_bundle: boolean; stock: number }>();
  if (ids.length === 0) {
    return map;
  }
  const variants = await allRows<{ id: string; stock: number; active: number }>(
    db
      .prepare(
        `SELECT id, stock, active FROM variants WHERE id IN (${placeholders(ids.length)})`,
      )
      .bind(...ids),
  );
  const withAvailability = await attachAvailability(db, variants);
  for (const variant of withAvailability) {
    map.set(variant.id, {
      available: variant.available,
      active: variant.active,
      is_bundle: variant.is_bundle,
      stock: variant.stock,
    });
  }
  return map;
}

export async function getVariantAvailability(
  db: D1Database,
  variantId: string,
): Promise<{ available: number; active: number; is_bundle: boolean; stock: number } | null> {
  const variant = await firstRow<{ id: string; stock: number; active: number }>(
    db.prepare("SELECT id, stock, active FROM variants WHERE id = ?").bind(variantId),
  );
  if (!variant) {
    return null;
  }
  const [withAvailability] = await attachAvailability(db, [variant]);
  if (!withAvailability) {
    return null;
  }
  return {
    available: withAvailability.available,
    active: withAvailability.active,
    is_bundle: withAvailability.is_bundle,
    stock: withAvailability.stock,
  };
}

/**
 * Turn order or cart lines into the stock units they consume. Direct variants
 * consume themselves; bundles consume their components.
 */
export async function explodeToStockUnits(
  db: D1Database,
  items: ReadonlyArray<{ variant_id: string | null; qty: number }>,
): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  const variantIds = [
    ...new Set(items.map((item) => item.variant_id).filter((id): id is string => Boolean(id))),
  ];
  const componentsByBundle = await getBundleComponentsMap(db, variantIds);

  for (const item of items) {
    if (!item.variant_id || item.qty <= 0) {
      continue;
    }
    const components = componentsByBundle.get(item.variant_id);
    if (components && components.length > 0) {
      for (const component of components) {
        const units = item.qty * component.qty;
        totals.set(
          component.component_variant_id,
          (totals.get(component.component_variant_id) ?? 0) + units,
        );
      }
    } else {
      totals.set(item.variant_id, (totals.get(item.variant_id) ?? 0) + item.qty);
    }
  }
  return totals;
}
