"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/app/admin/actions";
import { AdminAuthError, requireAdmin } from "@/lib/store/admin-auth";
import { specsToJson } from "@/lib/store/catalog";
import { firstRow, getDb } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import type { SupplierRow } from "@/lib/store/types";
import {
  coerceConfigFromFormData,
  mergeAdapterConfig,
} from "@/lib/suppliers/config";
import {
  getSupplierAdapter,
  isSupplierAdapterKind,
} from "@/lib/suppliers/registry";

function strField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function checkboxField(formData: FormData, name: string): boolean {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "1";
}

function messageOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Check the values and try again.";
}

function slugifyHandle(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned || "draft-product";
}

/**
 * Update `adapter_kind`, `config_json` (operational settings only; secrets
 * are never stored in D1), and `webhook_enabled` for a supplier.
 */
export async function saveSupplierAdapterAction(
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const supplierId = strField(formData, "supplier_id") || strField(formData, "id");
    if (!supplierId) {
      return { error: "Missing supplier id." };
    }

    const adapterKindRaw = strField(formData, "adapter_kind");
    if (!isSupplierAdapterKind(adapterKindRaw)) {
      return { error: `Unknown supplier adapter kind "${adapterKindRaw}".` };
    }
    const adapter = getSupplierAdapter(adapterKindRaw);
    if (!adapter) {
      return { error: `Supplier adapter "${adapterKindRaw}" is not registered.` };
    }

    const db = await getDb();
    const supplier = await firstRow<SupplierRow>(
      db.prepare("SELECT * FROM suppliers WHERE id = ?").bind(supplierId),
    );
    if (!supplier) {
      return { error: "That supplier no longer exists. Reload the supplier list." };
    }

    const coerced = coerceConfigFromFormData(adapter, formData);
    for (const secretKey of adapter.secretEnvKeys) {
      delete coerced[String(secretKey)];
    }

    const webhookEnabled =
      adapter.capabilities.webhooks && checkboxField(formData, "webhook_enabled") ? 1 : 0;

    await db
      .prepare(
        "UPDATE suppliers SET adapter_kind = ?, config_json = ?, webhook_enabled = ? WHERE id = ?",
      )
      .bind(adapter.kind, JSON.stringify(coerced), webhookEnabled, supplier.id)
      .run();

    revalidatePath("/admin/suppliers");
    revalidatePath("/admin/products");
    return {
      ok: `Saved ${adapter.label} settings for "${supplier.name}".`,
    };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

/**
 * Run the supplier adapter's `testConnection` check and return its status
 * message without ever exposing secret values.
 */
export async function testSupplierConnectionAction(
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const supplierId = strField(formData, "supplier_id") || strField(formData, "id");
    if (!supplierId) {
      return { error: "Missing supplier id." };
    }

    const db = await getDb();
    const supplier = await firstRow<SupplierRow>(
      db.prepare("SELECT * FROM suppliers WHERE id = ?").bind(supplierId),
    );
    if (!supplier) {
      return { error: "That supplier no longer exists. Reload the supplier list." };
    }

    const kind = supplier.adapter_kind ?? "manual";
    const adapter = getSupplierAdapter(kind);
    if (!adapter) {
      return { error: `Supplier adapter "${kind}" is not registered.` };
    }

    const env = await getEnv();
    const config = mergeAdapterConfig(adapter, supplier.config_json);
    const result = await adapter.testConnection(env, config);
    const latencySuffix =
      typeof result.latencyMs === "number" ? ` (${result.latencyMs} ms)` : "";

    if (result.ok) {
      return { ok: `${result.message}${latencySuffix}` };
    }
    return { error: `${result.message}${latencySuffix}` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

/**
 * Look up a product via the supplier's adapter and import it as a DRAFT
 * product (`status = 'draft'`) with inactive (`active = 0`) variants.
 * Never invents missing prices, stock counts, or copy.
 */
export async function importSupplierDraftAction(
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const supplierId = strField(formData, "supplier_id") || strField(formData, "id");
    const query = strField(formData, "query");
    if (!supplierId) {
      return { error: "Missing supplier id." };
    }
    if (!query) {
      return { error: "Enter a part number, SKU, or product query to import." };
    }

    const db = await getDb();
    const supplier = await firstRow<SupplierRow>(
      db.prepare("SELECT * FROM suppliers WHERE id = ?").bind(supplierId),
    );
    if (!supplier) {
      return { error: "That supplier no longer exists. Reload the supplier list." };
    }

    const kind = supplier.adapter_kind ?? "manual";
    const adapter = getSupplierAdapter(kind);
    if (!adapter) {
      return { error: `Supplier adapter "${kind}" is not registered.` };
    }
    if (!adapter.capabilities.catalogLookup) {
      return { error: `${adapter.label} does not support catalog lookup imports.` };
    }

    const env = await getEnv();
    const config = mergeAdapterConfig(adapter, supplier.config_json);
    const drafts = await adapter.lookupProduct(env, config, query);
    if (drafts.length === 0) {
      return { error: `No catalog results returned for "${query}".` };
    }

    const draft = drafts[0];
    if (!draft) {
      return { error: `No catalog results returned for "${query}".` };
    }

    const productId = crypto.randomUUID();
    const baseHandle = slugifyHandle(draft.title || draft.externalId);
    const existingHandle = await firstRow<{ id: string }>(
      db.prepare("SELECT id FROM products WHERE handle = ?").bind(baseHandle),
    );
    const handle = existingHandle
      ? `${baseHandle}-${productId.slice(0, 6)}`
      : baseHandle;

    const specsEntries = Object.entries(draft.specs ?? {}).map(([name, value]) => ({
      name,
      value,
    }));
    const now = Date.now();

    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO products (
             id, handle, title, brand, description, specs_json,
             status, country_of_origin, manufacturer, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)`,
        )
        .bind(
          productId,
          handle,
          draft.title || draft.externalId,
          draft.brand || "",
          draft.description || "",
          specsToJson(specsEntries),
          draft.countryOfOrigin ?? "",
          draft.manufacturer ?? null,
          now,
          now,
        ),
    ];

    const variantsToInsert =
      draft.variants.length > 0
        ? draft.variants
        : [
            {
              supplierSku: draft.externalId,
              title: "Default",
              costCents: 0,
              weightG: 0,
              isDigital: adapter.capabilities.isDigital,
              meta: {},
            },
          ];

    for (const [index, variant] of variantsToInsert.entries()) {
      const candidateSku = variant.supplierSku.trim() || `${kind.toUpperCase()}-${productId.slice(0, 6)}-${index + 1}`;
      const existingSku = await firstRow<{ id: string }>(
        db.prepare("SELECT id FROM variants WHERE sku = ?").bind(candidateSku),
      );
      const sku = existingSku
        ? `${candidateSku}-${crypto.randomUUID().slice(0, 6)}`
        : candidateSku;

      const priceCents =
        typeof variant.suggestedPriceCents === "number" &&
        Number.isFinite(variant.suggestedPriceCents) &&
        variant.suggestedPriceCents >= 0
          ? Math.round(variant.suggestedPriceCents)
          : 0;
      const costCents =
        typeof variant.costCents === "number" &&
        Number.isFinite(variant.costCents) &&
        variant.costCents >= 0
          ? Math.round(variant.costCents)
          : 0;
      const weightG =
        typeof variant.weightG === "number" &&
        Number.isFinite(variant.weightG) &&
        variant.weightG >= 0
          ? Math.round(variant.weightG)
          : 0;

      statements.push(
        db
          .prepare(
            `INSERT INTO variants (
               id, product_id, sku, title, price_cents, cost_cents, stock, weight_g,
               fulfilment, supplier_id, supplier_sku, supplier_variant_meta_json, is_digital,
               active, sort
             ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'supplier', ?, ?, ?, ?, 0, ?)`,
          )
          .bind(
            crypto.randomUUID(),
            productId,
            sku,
            variant.title || "Default",
            priceCents,
            costCents,
            weightG,
            supplier.id,
            variant.supplierSku,
            JSON.stringify(variant.meta ?? {}),
            variant.isDigital ? 1 : 0,
            index,
          ),
      );
    }

    await db.batch(statements);

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/admin/suppliers");

    const extraCount =
      drafts.length > 1 ? ` (first of ${drafts.length} matches)` : "";
    return {
      ok: `Imported draft "${draft.title || draft.externalId}" (${variantsToInsert.length} variant${variantsToInsert.length === 1 ? "" : "s"})${extraCount}. Review and complete product details before publishing.`,
    };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}
