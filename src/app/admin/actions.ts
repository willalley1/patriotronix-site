"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { AdminAuthError, requireAdmin } from "@/lib/store/admin-auth";
import { specsToJson } from "@/lib/store/catalog";
import { allRows, firstRow, getDb } from "@/lib/store/db";
import { sendEmail } from "@/lib/store/email";
import { getEnv } from "@/lib/store/env";
import { parsePriceToCents } from "@/lib/store/money";
import { sendRestockAlerts } from "@/lib/store/notifications";
import { createSupplierPurchaseOrders, fulfilOrder } from "@/lib/store/orders";
import { readSettings, writeSettings } from "@/lib/store/settings";
import type { MediaRow, ProductRow, VariantRow } from "@/lib/store/types";
import {
  activeProductIssues,
  discountInputSchema,
  inventoryAdjustSchema,
  parseJsonArray,
  productInputSchema,
  settingsInputSchema,
  shippingRateInputSchema,
  supplierInputSchema,
} from "@/lib/store/validate";

export type ActionState = { error?: string; ok?: string };

export type ProductFormState = ActionState & {
  fieldErrors?: Record<string, string>;
  productId?: string;
};

const idInputSchema = z.object({ id: z.string().trim().min(1, "Missing id.") });

const fulfilInputSchema = z.object({
  order_id: z.string().trim().min(1, "Missing order."),
  carrier: z.string().trim().min(1, "Carrier is required.").max(80),
  tracking: z.string().trim().min(1, "Tracking number is required.").max(120),
});

const orderIdInputSchema = z.object({ order_id: z.string().trim().min(1, "Missing order.") });

const poIdInputSchema = z.object({
  po_id: z.string().trim().min(1, "Missing purchase order."),
});

const bundleComponentSchema = z.object({
  component_variant_id: z.string().trim().min(1, "Pick a component variant."),
  qty: z.coerce.number().int().min(1, "Quantity must be 1 or more.").max(99),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** DOM File and the Worker's File are structurally the same here; check shape, not the constructor. */
function isUploadFile(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    "arrayBuffer" in value &&
    "name" in value &&
    "size" in value
  );
}

function rawString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function strField(formData: FormData, name: string): string {
  return rawString(formData, name).trim();
}

/** First non-empty trimmed string among alias field names (forms differ slightly by page). */
function firstField(formData: FormData, names: string[]): string {
  for (const name of names) {
    const value = strField(formData, name);
    if (value) {
      return value;
    }
  }
  return "";
}

function checkboxField(formData: FormData, name: string): boolean {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "1";
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

function messageOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Check the values and try again.";
}

function isUniqueError(error: unknown): boolean {
  return messageOf(error).toLowerCase().includes("unique");
}

function firstIssueMessage(issues: ReadonlyArray<{ message: string }>): string {
  const first = issues[0];
  return first ? first.message : "Check the highlighted fields.";
}

function fieldErrorsOf(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (key && !out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}

function emailLooksValid(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function safeFileName(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return cleaned || "image";
}

function altFromFileName(name: string): string {
  return name
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[-_]+/g, " ")
    .trim()
    .slice(0, 120);
}

function revalidateProduct(productId?: string): void {
  revalidatePath("/admin/products");
  revalidatePath("/admin");
  revalidatePath("/store");
  if (productId) {
    revalidatePath(`/admin/products/${productId}`);
  }
}

/**
 * Create or update a product with its variants, collections and media.
 * Variants keep their ids across edits; a variant submitted without an id is
 * matched back to this product's variant with the same SKU so a re-save after
 * creating the product updates instead of colliding. A removed variant that
 * order history (or the stock audit) references is deactivated, never deleted.
 */
export async function saveProduct(
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  try {
    const identity = await requireAdmin();
    const db = await getDb();
    const env = await getEnv();
    const now = Date.now();

    const specs = parseJsonArray(formData.get("specs")).filter(
      (entry): entry is Record<string, unknown> =>
        isRecord(entry) && typeof entry.name === "string" && entry.name.trim() !== "",
    );
    const variantsRaw = parseJsonArray(formData.get("variants")).filter((entry) => {
      if (!isRecord(entry)) {
        return false;
      }
      const sku = typeof entry.sku === "string" ? entry.sku.trim() : "";
      const title = typeof entry.title === "string" ? entry.title.trim() : "";
      const price = typeof entry.price === "string" ? entry.price.trim() : "";
      return !(sku === "" && title === "" && price === "");
    });
    const collectionIds = [
      ...new Set(
        formData
          .getAll("collections")
          .filter((value): value is string => typeof value === "string")
          .map((value) => value.trim())
          .filter((value) => value !== ""),
      ),
    ];

    const parsed = productInputSchema.safeParse({
      id: strField(formData, "id") || undefined,
      title: strField(formData, "title"),
      handle: strField(formData, "handle"),
      brand: strField(formData, "brand"),
      description: rawString(formData, "description"),
      status: strField(formData, "status"),
      specs,
      collections: collectionIds,
      variants: variantsRaw,
      box_contents: rawString(formData, "box_contents"),
      compatibility_notes: rawString(formData, "compatibility_notes"),
      country_of_origin: rawString(formData, "country_of_origin"),
      hs_code: rawString(formData, "hs_code"),
      featured: checkboxField(formData, "featured"),
    });
    if (!parsed.success) {
      return {
        error: firstIssueMessage(parsed.error.issues),
        fieldErrors: fieldErrorsOf(parsed.error.issues),
      };
    }
    const input = parsed.data;

    // Money arrives as dollar strings and is converted once, to integer cents.
    const moneyByIndex: { price_cents: number; cost_cents: number }[] = [];
    for (const [index, variant] of input.variants.entries()) {
      const priceCents = parsePriceToCents(variant.price);
      if (priceCents === null) {
        return {
          error: `Variant ${index + 1} (${variant.sku}): enter the price in dollars, e.g. 12.34.`,
          fieldErrors: { [`variants.${index}.price`]: "Enter a price in dollars, e.g. 12.34." },
        };
      }
      const costText = variant.cost.trim();
      const costCents = costText === "" ? 0 : parsePriceToCents(costText);
      if (costCents === null) {
        return {
          error: `Variant ${index + 1} (${variant.sku}): enter the cost in dollars, e.g. 4.50.`,
          fieldErrors: { [`variants.${index}.cost`]: "Enter a cost in dollars, e.g. 4.50." },
        };
      }
      moneyByIndex.push({ price_cents: priceCents, cost_cents: costCents });
    }

    const seenSkus = new Map<string, number>();
    for (const [index, variant] of input.variants.entries()) {
      if (variant.fulfilment === "supplier" && !variant.supplier_id?.trim()) {
        return {
          error: `Variant ${index + 1} (${variant.sku}) is supplier-fulfilled but has no supplier.`,
        };
      }
      const key = variant.sku.toLowerCase();
      if (seenSkus.has(key)) {
        return { error: `SKU "${variant.sku}" appears twice. Every variant needs its own SKU.` };
      }
      seenSkus.set(key, index);
    }

    let existingProduct: ProductRow | null = null;
    if (input.id) {
      existingProduct = await firstRow<ProductRow>(
        db.prepare("SELECT * FROM products WHERE id = ?").bind(input.id),
      );
      if (!existingProduct) {
        return { error: "That product no longer exists. Reload the product list." };
      }
    }
    const productId = existingProduct?.id ?? crypto.randomUUID();

    const handleOwner = await firstRow<{ id: string }>(
      db.prepare("SELECT id FROM products WHERE handle = ? AND id <> ?").bind(input.handle, productId),
    );
    if (handleOwner) {
      return {
        error: `Handle "${input.handle}" is already used by another product.`,
        fieldErrors: { handle: "That handle is already in use." },
      };
    }

    if (collectionIds.length > 0) {
      const found = await allRows<{ id: string }>(
        db
          .prepare(`SELECT id FROM collections WHERE id IN (${placeholders(collectionIds.length)})`)
          .bind(...collectionIds),
      );
      if (found.length !== collectionIds.length) {
        return { error: "One of the selected collections no longer exists. Reload this page." };
      }
    }

    const supplierIds = [
      ...new Set(
        input.variants
          .map((variant) => variant.supplier_id?.trim() ?? "")
          .filter((value) => value !== ""),
      ),
    ];
    if (supplierIds.length > 0) {
      const found = await allRows<{ id: string }>(
        db
          .prepare(`SELECT id FROM suppliers WHERE id IN (${placeholders(supplierIds.length)})`)
          .bind(...supplierIds),
      );
      if (found.length !== supplierIds.length) {
        return { error: "One of the selected suppliers no longer exists. Reload this page." };
      }
    }

    const skuList = input.variants.map((variant) => variant.sku);
    const skuRows = await allRows<{ id: string; sku: string; product_id: string }>(
      db
        .prepare(`SELECT id, sku, product_id FROM variants WHERE sku IN (${placeholders(skuList.length)})`)
        .bind(...skuList),
    );
    for (const row of skuRows) {
      if (row.product_id !== productId) {
        return {
          error: `SKU "${row.sku}" is already used by another product. Pick a different SKU.`,
        };
      }
    }

    const existingVariants = existingProduct
      ? await allRows<VariantRow>(
          db.prepare("SELECT * FROM variants WHERE product_id = ?").bind(productId),
        )
      : [];
    const existingById = new Map(existingVariants.map((variant) => [variant.id, variant]));
    const existingBySku = new Map(existingVariants.map((variant) => [variant.sku, variant]));
    const existingByLowerSku = new Map(
      existingVariants.map((variant) => [variant.sku.toLowerCase(), variant]),
    );

    type ResolvedVariant = {
      targetId: string | undefined;
      sku: string;
      title: string;
      price_cents: number;
      cost_cents: number;
      stock: number;
      weight_g: number;
      fulfilment: "self" | "supplier";
      supplier_id: string | null;
      supplier_sku: string | null;
      is_digital: number;
      active: number;
    };
    const resolved: ResolvedVariant[] = [];
    const claimedIds = new Set<string>();
    for (const [index, variant] of input.variants.entries()) {
      const money = moneyByIndex[index];
      if (!money) {
        return { error: "Variant prices could not be read. Reload and try again." };
      }
      let targetId: string | undefined;
      const bySubmittedId = variant.id ? existingById.get(variant.id) : undefined;
      if (bySubmittedId) {
        targetId = bySubmittedId.id;
      } else {
        const bySku =
          existingBySku.get(variant.sku) ?? existingByLowerSku.get(variant.sku.toLowerCase());
        if (bySku) {
          targetId = bySku.id;
        }
      }
      if (targetId) {
        if (claimedIds.has(targetId)) {
          return { error: `SKU "${variant.sku}" maps to a variant that is already on this form.` };
        }
        claimedIds.add(targetId);
      }
      resolved.push({
        targetId,
        sku: variant.sku,
        title: variant.title,
        price_cents: money.price_cents,
        cost_cents: money.cost_cents,
        stock: variant.stock,
        weight_g: variant.is_digital ? 0 : variant.weight_g,
        fulfilment: variant.fulfilment,
        supplier_id:
          variant.fulfilment === "supplier" ? variant.supplier_id?.trim() || null : null,
        supplier_sku:
          variant.fulfilment === "supplier" ? variant.supplier_sku?.trim() || null : null,
        is_digital: variant.is_digital ? 1 : 0,
        active: variant.active ? 1 : 0,
      });
    }

    const keptIds = new Set(
      resolved.map((variant) => variant.targetId).filter((id): id is string => Boolean(id)),
    );
    const removedVariants = existingVariants.filter((variant) => !keptIds.has(variant.id));
    const referencedVariantIds = new Set<string>();
    if (removedVariants.length > 0) {
      const removedIds = removedVariants.map((variant) => variant.id);
      const locked = placeholders(removedIds.length);
      const [fromOrders, fromMovements] = await Promise.all([
        allRows<{ variant_id: string }>(
          db
            .prepare(`SELECT variant_id FROM order_items WHERE variant_id IN (${locked})`)
            .bind(...removedIds),
        ),
        allRows<{ variant_id: string }>(
          db
            .prepare(`SELECT variant_id FROM inventory_movements WHERE variant_id IN (${locked})`)
            .bind(...removedIds),
        ),
      ]);
      for (const row of [...fromOrders, ...fromMovements]) {
        referencedVariantIds.add(row.variant_id);
      }
    }

    const existingMedia = existingProduct
      ? await allRows<MediaRow>(
          db.prepare("SELECT * FROM media WHERE product_id = ? ORDER BY sort, created_at").bind(productId),
        )
      : [];
    const existingMediaById = new Map(existingMedia.map((media) => [media.id, media]));
    const removeMediaIdSet = new Set(
      formData
        .getAll("remove_media")
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter((value) => value !== ""),
    );
    const mediaToRemove = existingMedia.filter((media) => removeMediaIdSet.has(media.id));
    const altUpdates: { id: string; alt: string }[] = [];
    for (const [key, value] of formData.entries()) {
      if (!key.startsWith("media_alt_") || typeof value !== "string") {
        continue;
      }
      const mediaId = key.slice("media_alt_".length);
      if (existingMediaById.has(mediaId) && !removeMediaIdSet.has(mediaId)) {
        altUpdates.push({ id: mediaId, alt: value.trim().slice(0, 300) });
      }
    }
    const maxMediaSort = existingMedia.reduce((max, media) => Math.max(max, media.sort), -1);

    const files = formData
      .getAll("media")
      .filter((value): value is File => isUploadFile(value) && value.size > 0);
    if (files.length > 10) {
      return { error: "Add at most 10 images at a time." };
    }
    for (const file of files) {
      if (file.size > 10 * 1024 * 1024) {
        return { error: `"${file.name}" is larger than 10 MB. Resize it and try again.` };
      }
      if (file.type && !file.type.startsWith("image/")) {
        return { error: `"${file.name}" is not an image. Media uploads accept images only.` };
      }
    }

    const uploaded: { key: string; alt: string; sort: number }[] = [];
    const removeDatasheet = checkboxField(formData, "remove_datasheet");
    const datasheetFile = formData.get("datasheet");
    let datasheetKey: string | null = removeDatasheet
      ? null
      : (existingProduct?.datasheet_key ?? null);
    let uploadedDatasheet: string | null = null;

    if (input.status === "active") {
      const keptImages = existingMedia.filter((media) => !removeMediaIdSet.has(media.id)).length;
      const hasNewDatasheet = isUploadFile(datasheetFile) && datasheetFile.size > 0;
      const issues = activeProductIssues({
        description: input.description,
        specs: input.specs,
        imageCount: keptImages + files.length,
        datasheetKey: hasNewDatasheet ? "new" : datasheetKey,
        box_contents: input.box_contents,
        compatibility_notes: input.compatibility_notes,
        country_of_origin: input.country_of_origin,
        hs_code: input.hs_code,
        variants: resolved.map((variant) => ({
          weight_g: variant.weight_g,
          active: variant.active === 1,
          is_digital: variant.is_digital === 1,
        })),
      });
      if (issues.length > 0) {
        return {
          error: `Cannot set Active yet: ${issues[0]?.message ?? "complete the data standard."}`,
          fieldErrors: Object.fromEntries(issues.map((issue) => [issue.field, issue.message])),
        };
      }
    }

    try {
      if (isUploadFile(datasheetFile) && datasheetFile.size > 0) {
        if (datasheetFile.size > 20 * 1024 * 1024) {
          return { error: `"${datasheetFile.name}" is larger than 20 MB.` };
        }
        if (datasheetFile.type && datasheetFile.type !== "application/pdf") {
          return { error: `"${datasheetFile.name}" is not a PDF.` };
        }
        uploadedDatasheet = `datasheets/${crypto.randomUUID()}-${safeFileName(datasheetFile.name)}`;
        await env.MEDIA.put(uploadedDatasheet, await datasheetFile.arrayBuffer(), {
          httpMetadata: { contentType: "application/pdf" },
        });
        datasheetKey = uploadedDatasheet;
      }

      for (const [index, file] of files.entries()) {
        const key = `products/${crypto.randomUUID()}-${safeFileName(file.name)}`;
        const buffer = await file.arrayBuffer();
        await env.MEDIA.put(key, buffer, {
          httpMetadata: { contentType: file.type || "application/octet-stream" },
        });
        uploaded.push({
          key,
          alt: altFromFileName(file.name),
          sort: maxMediaSort + 1 + index,
        });
      }
    } catch {
      for (const item of uploaded) {
        try {
          await env.MEDIA.delete(item.key);
        } catch {
          // Best-effort cleanup; the upload error below is what the owner sees.
        }
      }
      if (uploadedDatasheet) {
        try {
          await env.MEDIA.delete(uploadedDatasheet);
        } catch {
          // Best-effort cleanup.
        }
      }
      return {
        error: "Upload failed. Check that the MEDIA (R2) binding is configured, then try again.",
      };
    }

    const statements: D1PreparedStatement[] = [];
    if (existingProduct) {
      statements.push(
        db
          .prepare(
            `UPDATE products SET handle = ?, title = ?, brand = ?, description = ?, specs_json = ?,
               datasheet_key = ?, status = ?, box_contents = ?, compatibility_notes = ?,
               country_of_origin = ?, hs_code = ?, featured = ?, updated_at = ? WHERE id = ?`,
          )
          .bind(
            input.handle,
            input.title,
            input.brand,
            input.description,
            specsToJson(input.specs),
            datasheetKey,
            input.status,
            input.box_contents,
            input.compatibility_notes,
            input.country_of_origin,
            input.hs_code,
            input.featured ? 1 : 0,
            now,
            productId,
          ),
      );
    } else {
      statements.push(
        db
          .prepare(
            `INSERT INTO products (id, handle, title, brand, description, specs_json, datasheet_key,
               status, created_at, updated_at, box_contents, compatibility_notes,
               country_of_origin, hs_code, featured)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            productId,
            input.handle,
            input.title,
            input.brand,
            input.description,
            specsToJson(input.specs),
            datasheetKey,
            input.status,
            now,
            now,
            input.box_contents,
            input.compatibility_notes,
            input.country_of_origin,
            input.hs_code,
            input.featured ? 1 : 0,
          ),
      );
    }

    statements.push(
      db.prepare("DELETE FROM product_collections WHERE product_id = ?").bind(productId),
    );
    for (const collectionId of collectionIds) {
      statements.push(
        db
          .prepare("INSERT INTO product_collections (product_id, collection_id) VALUES (?, ?)")
          .bind(productId, collectionId),
      );
    }

    // Removed variants go first so a freed SKU can be reused by a kept variant
    // in the same batch. Referenced ones are deactivated and keep their SKU.
    for (const variant of removedVariants) {
      if (referencedVariantIds.has(variant.id)) {
        statements.push(
          db.prepare("UPDATE variants SET active = 0 WHERE id = ?").bind(variant.id),
        );
      } else {
        statements.push(db.prepare("DELETE FROM variants WHERE id = ?").bind(variant.id));
      }
    }

    for (const [index, variant] of resolved.entries()) {
      if (variant.targetId) {
        statements.push(
          db
            .prepare(
              `UPDATE variants SET sku = ?, title = ?, price_cents = ?, cost_cents = ?,
                 weight_g = ?, fulfilment = ?, supplier_id = ?, supplier_sku = ?,
                 is_digital = ?, active = ?, sort = ?
               WHERE id = ? AND product_id = ?`,
            )
            .bind(
              variant.sku,
              variant.title,
              variant.price_cents,
              variant.cost_cents,
              variant.weight_g,
              variant.fulfilment,
              variant.supplier_id,
              variant.supplier_sku,
              variant.is_digital,
              variant.active,
              index,
              variant.targetId,
              productId,
            ),
        );
        // Existing stock changes only through inventory actions or sales;
        // a product edit must never overwrite a concurrent stock change.
      } else {
        const newVariantId = crypto.randomUUID();
        statements.push(
          db
            .prepare(
              `INSERT INTO variants (id, product_id, sku, title, price_cents, cost_cents, stock,
                 weight_g, fulfilment, supplier_id, supplier_sku, is_digital, active, sort)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(
              newVariantId,
              productId,
              variant.sku,
              variant.title,
              variant.price_cents,
              variant.cost_cents,
              variant.stock,
              variant.weight_g,
              variant.fulfilment,
              variant.supplier_id,
              variant.supplier_sku,
              variant.is_digital,
              variant.active,
              index,
            ),
        );
        if (variant.stock !== 0) {
          statements.push(
            db
              .prepare(
                `INSERT INTO inventory_movements (id, variant_id, delta, reason, order_id, actor, created_at)
                 VALUES (?, ?, ?, 'initial', NULL, ?, ?)`,
              )
              .bind(crypto.randomUUID(), newVariantId, variant.stock, identity.email, now),
          );
        }
      }
    }

    for (const update of altUpdates) {
      statements.push(
        db
          .prepare("UPDATE media SET alt = ? WHERE id = ? AND product_id = ?")
          .bind(update.alt, update.id, productId),
      );
    }
    for (const media of mediaToRemove) {
      statements.push(
        db.prepare("DELETE FROM media WHERE id = ? AND product_id = ?").bind(media.id, productId),
      );
    }
    for (const item of uploaded) {
      statements.push(
        db
          .prepare(
            "INSERT INTO media (id, product_id, r2_key, alt, sort, created_at) VALUES (?, ?, ?, ?, ?, ?)",
          )
          .bind(crypto.randomUUID(), productId, item.key, item.alt, item.sort, now),
      );
    }

    try {
      await db.batch(statements);
    } catch (error) {
      for (const item of uploaded) {
        try {
          await env.MEDIA.delete(item.key);
        } catch {
          // Best-effort cleanup of orphaned uploads.
        }
      }
      if (uploadedDatasheet) {
        try {
          await env.MEDIA.delete(uploadedDatasheet);
        } catch {
          // Best-effort cleanup of orphaned uploads.
        }
      }
      if (isUniqueError(error)) {
        return {
          error:
            "That handle or SKU is already in use. Change it and save again — nothing was written.",
        };
      }
      throw error;
    }

    for (const media of mediaToRemove) {
      try {
        await env.MEDIA.delete(media.r2_key);
      } catch {
        // The database row is gone; an orphaned object is harmless and loud in R2 logs.
      }
    }

    const previousDatasheet = existingProduct?.datasheet_key ?? null;
    if (previousDatasheet && previousDatasheet !== datasheetKey) {
      try {
        await env.MEDIA.delete(previousDatasheet);
      } catch {
        // Same: the row no longer points at it.
      }
    }

    try {
      await sendRestockAlerts(env, db);
    } catch {
      // Alerts can retry on the next stock change.
    }
    revalidateProduct(productId);
    revalidatePath("/");
    return { ok: "Product saved.", productId };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    if (isUniqueError(error)) {
      return {
        error:
          "That handle or SKU is already in use. Change it and save again — nothing was written.",
      };
    }
    return { error: messageOf(error) };
  }
}

/** Archive, never hard-delete: order history keeps pointing at this product. */
export async function archiveProduct(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = idInputSchema.safeParse({ id: strField(formData, "id") });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    const db = await getDb();
    const product = await firstRow<{ id: string }>(
      db.prepare("SELECT id FROM products WHERE id = ?").bind(parsed.data.id),
    );
    if (!product) {
      return { error: "That product no longer exists." };
    }
    await db
      .prepare("UPDATE products SET status = 'archived', updated_at = ? WHERE id = ?")
      .bind(Date.now(), parsed.data.id)
      .run();
    revalidateProduct(parsed.data.id);
    return { ok: "Product archived. It no longer appears in the store." };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

/** Adjust one variant's stock and write the audit movement in the same batch. */
export async function adjustStock(formData: FormData): Promise<ActionState> {
  try {
    const identity = await requireAdmin();
    const parsed = inventoryAdjustSchema.safeParse({
      variant_id: strField(formData, "variant_id"),
      delta: rawString(formData, "delta"),
      reason: rawString(formData, "reason"),
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    const db = await getDb();
    const variant = await firstRow<{ id: string; sku: string; product_id: string }>(
      db.prepare("SELECT id, sku, product_id FROM variants WHERE id = ?").bind(parsed.data.variant_id),
    );
    if (!variant) {
      return { error: "That variant no longer exists. Search again and pick it from the list." };
    }
    await db.batch([
      db
        .prepare("UPDATE variants SET stock = stock + ? WHERE id = ?")
        .bind(parsed.data.delta, variant.id),
      db
        .prepare(
          `INSERT INTO inventory_movements (id, variant_id, delta, reason, order_id, actor, created_at)
           VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          variant.id,
          parsed.data.delta,
          parsed.data.reason,
          identity.email,
          Date.now(),
        ),
    ]);
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${variant.product_id}`);
    revalidatePath("/admin");
    revalidatePath("/store");
    if (parsed.data.delta > 0) {
      try {
        const env = await getEnv();
        await sendRestockAlerts(env, db);
      } catch {
        // Stock is adjusted; restock mail can retry on a later change.
      }
    }
    revalidatePath("/");
    const signed = parsed.data.delta > 0 ? `+${parsed.data.delta}` : `${parsed.data.delta}`;
    return { ok: `Stock for ${variant.sku} adjusted by ${signed}.` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

/**
 * Replace the component list for a bundle variant. A bundle has no stock of
 * its own; checkout and refunds move component stock. An empty list clears the
 * bundle relationship and returns the variant to ordinary stock.
 */
export async function saveBundle(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const bundleVariantId = strField(formData, "bundle_variant_id");
    if (!bundleVariantId) {
      return { error: "Choose the variant that should act as a bundle." };
    }
    const clearBundle = strField(formData, "intent") === "clear";
    const rawComponents = clearBundle ? [] : parseJsonArray(formData.get("components"));
    if (rawComponents.length > 20) {
      return { error: "A bundle can have at most 20 component rows." };
    }
    const parsed = z.array(bundleComponentSchema).safeParse(rawComponents);
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    const components = parsed.data;
    const seen = new Set<string>();
    for (const component of components) {
      if (component.component_variant_id === bundleVariantId) {
        return { error: "A bundle cannot include itself as a component." };
      }
      if (seen.has(component.component_variant_id)) {
        return { error: "Each component can appear only once in a bundle." };
      }
      seen.add(component.component_variant_id);
    }

    const db = await getDb();
    const bundleVariant = await firstRow<{ id: string; sku: string }>(
      db.prepare("SELECT id, sku FROM variants WHERE id = ?").bind(bundleVariantId),
    );
    if (!bundleVariant) {
      return { error: "That bundle variant no longer exists. Reload the page." };
    }

    if (components.length > 0) {
      const ids = components.map((component) => component.component_variant_id);
      const marks = placeholders(ids.length);
      const found = await allRows<{ id: string }>(
        db.prepare(`SELECT id FROM variants WHERE id IN (${marks})`).bind(...ids),
      );
      if (found.length !== ids.length) {
        return { error: "One of the component variants no longer exists. Reload the page." };
      }

      const nestedParent = await firstRow<{ bundle_variant_id: string }>(
        db
          .prepare(
            "SELECT bundle_variant_id FROM bundle_items WHERE component_variant_id = ? LIMIT 1",
          )
          .bind(bundleVariantId),
      );
      if (nestedParent) {
        return {
          error: "This variant is already a component of another bundle. Nested bundles are not supported.",
        };
      }

      const componentBundles = await allRows<{ bundle_variant_id: string }>(
        db
          .prepare(
            `SELECT DISTINCT bundle_variant_id FROM bundle_items WHERE bundle_variant_id IN (${marks})`,
          )
          .bind(...ids),
      );
      if (componentBundles.length > 0) {
        return { error: "One of the chosen components is itself a bundle. Pick a stocked variant." };
      }
    }

    const statements: D1PreparedStatement[] = [
      db.prepare("DELETE FROM bundle_items WHERE bundle_variant_id = ?").bind(bundleVariantId),
    ];
    for (const component of components) {
      statements.push(
        db
          .prepare(
            "INSERT INTO bundle_items (bundle_variant_id, component_variant_id, qty) VALUES (?, ?, ?)",
          )
          .bind(bundleVariantId, component.component_variant_id, component.qty),
      );
    }
    await db.batch(statements);

    const productRow = await firstRow<{ product_id: string }>(
      db.prepare("SELECT product_id FROM variants WHERE id = ?").bind(bundleVariantId),
    );
    revalidatePath("/admin/bundles");
    revalidatePath("/admin/products");
    if (productRow) {
      revalidatePath(`/admin/products/${productRow.product_id}`);
    }
    revalidatePath("/store");
    revalidatePath("/");
    return {
      ok:
        components.length > 0
          ? `Bundle ${bundleVariant.sku} now has ${components.length} component${components.length === 1 ? "" : "s"}.`
          : `Bundle components cleared for ${bundleVariant.sku}; it is a regular stocked variant again.`,
    };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

export async function saveSupplier(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = supplierInputSchema.safeParse({
      id: strField(formData, "id") || undefined,
      name: strField(formData, "name"),
      email: strField(formData, "email"),
      lead_time_days: rawString(formData, "lead_time_days"),
      notes: rawString(formData, "notes"),
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    if (parsed.data.email && !emailLooksValid(parsed.data.email)) {
      return { error: "Supplier email does not look like an email address." };
    }
    const db = await getDb();
    if (parsed.data.id) {
      const existing = await firstRow<{ id: string }>(
        db.prepare("SELECT id FROM suppliers WHERE id = ?").bind(parsed.data.id),
      );
      if (!existing) {
        return { error: "That supplier no longer exists. Reload the supplier list." };
      }
      await db
        .prepare(
          "UPDATE suppliers SET name = ?, email = ?, lead_time_days = ?, notes = ? WHERE id = ?",
        )
        .bind(
          parsed.data.name,
          parsed.data.email,
          parsed.data.lead_time_days,
          parsed.data.notes,
          parsed.data.id,
        )
        .run();
    } else {
      await db
        .prepare(
          "INSERT INTO suppliers (id, name, email, lead_time_days, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(
          crypto.randomUUID(),
          parsed.data.name,
          parsed.data.email,
          parsed.data.lead_time_days,
          parsed.data.notes,
          Date.now(),
        )
        .run();
    }
    revalidatePath("/admin/suppliers");
    revalidatePath("/admin/products");
    revalidatePath("/admin");
    return { ok: `Supplier "${parsed.data.name}" saved.` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

export async function saveDiscount(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const kind = strField(formData, "kind");
    const valueRaw = strField(formData, "value");
    let numericValue: number | undefined;
    if (kind === "percent") {
      if (!/^\d+$/.test(valueRaw)) {
        return { error: "Percent discounts take a whole number, e.g. 10 for 10%." };
      }
      numericValue = Number(valueRaw);
      if (numericValue < 1 || numericValue > 100) {
        return { error: "Percent discounts must be between 1 and 100." };
      }
    } else if (kind === "fixed") {
      const cents = parsePriceToCents(valueRaw);
      if (cents === null || cents <= 0) {
        return { error: "Fixed discounts take an amount in dollars, e.g. 5.00." };
      }
      numericValue = cents;
    }

    const minRaw = strField(formData, "min_subtotal_dollars");
    let minSubtotalCents = 0;
    if (minRaw !== "") {
      const cents = parsePriceToCents(minRaw);
      if (cents === null) {
        return { error: "Minimum subtotal must be in dollars, e.g. 25.00 (or blank for none)." };
      }
      minSubtotalCents = cents;
    }

    const expiresRaw = strField(formData, "expires_at");
    let expiresAt: number | null = null;
    if (expiresRaw !== "") {
      const parsedDate = Date.parse(expiresRaw);
      if (Number.isNaN(parsedDate)) {
        return { error: "Expiry date could not be read. Use the date picker." };
      }
      expiresAt = parsedDate;
    }

    const maxUsesRaw = strField(formData, "max_uses");
    const parsed = discountInputSchema.safeParse({
      code: strField(formData, "code"),
      kind: kind || undefined,
      value: numericValue,
      min_subtotal_cents: minSubtotalCents,
      max_uses: maxUsesRaw === "" ? undefined : maxUsesRaw,
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    const active = checkboxField(formData, "active") ? 1 : 0;
    const db = await getDb();
    await db
      .prepare(
        `INSERT INTO discounts (code, kind, value, min_subtotal_cents, expires_at, max_uses, used, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
         ON CONFLICT(code) DO UPDATE SET kind = excluded.kind, value = excluded.value,
           min_subtotal_cents = excluded.min_subtotal_cents, expires_at = excluded.expires_at,
           max_uses = excluded.max_uses, active = excluded.active`,
      )
      .bind(
        parsed.data.code,
        parsed.data.kind,
        parsed.data.value,
        parsed.data.min_subtotal_cents,
        expiresAt,
        parsed.data.max_uses ?? null,
        active,
        Date.now(),
      )
      .run();
    revalidatePath("/admin/discounts");
    revalidatePath("/admin");
    revalidatePath("/store");
    return { ok: `Discount ${parsed.data.code} saved.` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

export async function saveShippingRate(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const rateCents = parsePriceToCents(strField(formData, "rate"));
    if (rateCents === null) {
      return { error: "Shipping rate must be in dollars, e.g. 6.50." };
    }
    const sortRaw = strField(formData, "sort");
    const sort = sortRaw === "" ? 0 : Number(sortRaw);
    if (!Number.isInteger(sort) || sort < 0) {
      return { error: "Sort order must be a whole number of 0 or more." };
    }
    const parsed = shippingRateInputSchema.safeParse({
      id: strField(formData, "id") || undefined,
      label: strField(formData, "label"),
      rate_cents: rateCents,
      min_weight_g: rawString(formData, "min_weight_g"),
      max_weight_g: rawString(formData, "max_weight_g"),
      active: checkboxField(formData, "active"),
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    if (parsed.data.max_weight_g < parsed.data.min_weight_g) {
      return { error: "Maximum weight must be at least the minimum weight." };
    }
    const db = await getDb();
    if (parsed.data.id) {
      const existing = await firstRow<{ id: string }>(
        db.prepare("SELECT id FROM shipping_rates WHERE id = ?").bind(parsed.data.id),
      );
      if (!existing) {
        return { error: "That shipping rate no longer exists. Reload the shipping page." };
      }
      await db
        .prepare(
          `UPDATE shipping_rates SET label = ?, rate_cents = ?, min_weight_g = ?, max_weight_g = ?,
             active = ?, sort = ? WHERE id = ?`,
        )
        .bind(
          parsed.data.label,
          parsed.data.rate_cents,
          parsed.data.min_weight_g,
          parsed.data.max_weight_g,
          parsed.data.active ? 1 : 0,
          sort,
          parsed.data.id,
        )
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO shipping_rates (id, label, rate_cents, min_weight_g, max_weight_g, active, sort)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          parsed.data.label,
          parsed.data.rate_cents,
          parsed.data.min_weight_g,
          parsed.data.max_weight_g,
          parsed.data.active ? 1 : 0,
          sort,
        )
        .run();
    }
    revalidatePath("/admin/shipping");
    revalidatePath("/admin");
    revalidatePath("/store");
    return { ok: `Shipping rate "${parsed.data.label}" saved.` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

export async function saveSettings(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = settingsInputSchema.safeParse({
      checkout_enabled: checkboxField(formData, "checkout_enabled"),
      owner_email: strField(formData, "owner_email"),
      from_email: strField(formData, "from_email"),
      store_notice: rawString(formData, "store_notice"),
      tax_code: strField(formData, "tax_code"),
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    if (parsed.data.owner_email && !emailLooksValid(parsed.data.owner_email)) {
      return { error: "Owner email does not look like an email address." };
    }
    if (parsed.data.from_email && !emailLooksValid(parsed.data.from_email)) {
      return { error: "From email does not look like an email address." };
    }
    const db = await getDb();
    await writeSettings(db, {
      checkout_enabled: parsed.data.checkout_enabled ? "1" : "0",
      owner_email: parsed.data.owner_email,
      from_email: parsed.data.from_email,
      store_notice: parsed.data.store_notice,
      tax_code: parsed.data.tax_code,
    });
    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    revalidatePath("/store");
    return { ok: "Settings saved." };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

export async function fulfilOrderAction(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = fulfilInputSchema.safeParse({
      order_id: firstField(formData, ["order_id", "id"]),
      carrier: strField(formData, "carrier"),
      tracking: firstField(formData, ["tracking", "tracking_number"]),
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    const db = await getDb();
    const order = await firstRow<{ id: string; status: string }>(
      db.prepare("SELECT id, status FROM orders WHERE id = ?").bind(parsed.data.order_id),
    );
    if (!order) {
      return { error: "That order no longer exists." };
    }
    if (order.status !== "paid" && order.status !== "fulfilled") {
      return {
        error: `This order is ${order.status}. Only a paid order can be marked fulfilled.`,
      };
    }
    await fulfilOrder(db, parsed.data.order_id, parsed.data.carrier, parsed.data.tracking);

    // Best effort: the fulfilment is already recorded even if mail fails.
    const env = await getEnv();
    const settings = await readSettings(db);
    const buyer = await firstRow<{ email: string }>(
      db.prepare("SELECT email FROM orders WHERE id = ?").bind(parsed.data.order_id),
    );
    let mailNote = "";
    if (buyer?.email && settings.from_email) {
      const result = await sendEmail(env, settings.from_email, {
        to: buyer.email,
        subject: `Order ${parsed.data.order_id.slice(0, 8).toUpperCase()} shipped`,
        text: [
          "Your order is on its way.",
          "",
          `Carrier: ${parsed.data.carrier}`,
          `Tracking: ${parsed.data.tracking}`,
          "",
          "Reply to this address if anything looks wrong.",
        ].join("\n"),
      });
      mailNote = result.sent ? " The buyer was emailed the tracking." : " The buyer email was not sent.";
    } else {
      mailNote = " No buyer email was sent (missing order email or from address).";
    }

    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${parsed.data.order_id}`);
    revalidatePath("/admin");
    return { ok: `Order marked fulfilled with tracking.${mailNote}` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

export async function createSupplierPoAction(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = orderIdInputSchema.safeParse({
      order_id: firstField(formData, ["order_id", "id"]),
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    const db = await getDb();
    const order = await firstRow<{ id: string }>(
      db.prepare("SELECT id FROM orders WHERE id = ?").bind(parsed.data.order_id),
    );
    if (!order) {
      return { error: "That order no longer exists." };
    }
    const poIds = await createSupplierPurchaseOrders(db, parsed.data.order_id);
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${parsed.data.order_id}`);
    revalidatePath("/admin");
    if (poIds.length === 0) {
      return {
        error: "No supplier-fulfilled items on this order need a purchase order.",
      };
    }
    return {
      ok:
        poIds.length === 1
          ? "Created 1 supplier purchase order below. Email it when ready."
          : `Created ${poIds.length} supplier purchase orders below. Email each when ready.`,
    };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

type PoHeaderRow = {
  id: string;
  supplier_id: string;
  status: string;
  created_at: number;
  sent_at: number | null;
  supplier_name: string;
  supplier_email: string;
};

type PoItemRow = {
  sku: string;
  title: string;
  qty: number;
  order_id: string;
  order_email: string;
  shipping_json: string | null;
};

function flattenShipping(label: string, value: unknown, depth: number, out: string[]): void {
  if (depth > 3) {
    out.push(`${label}: ${JSON.stringify(value)}`);
    return;
  }
  if (value === null || value === undefined) {
    return;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    if (String(value).trim() !== "") {
      out.push(`${label}: ${String(value)}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    const parts = value
      .map((item) =>
        typeof item === "string" || typeof item === "number" || typeof item === "boolean"
          ? String(item)
          : JSON.stringify(item),
      )
      .filter((part) => part !== "");
    if (parts.length > 0) {
      out.push(`${label}: ${parts.join(", ")}`);
    }
    return;
  }
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      flattenShipping(label ? `${label}.${key}` : key, child, depth + 1, out);
    }
  }
}

function shippingLines(json: string | null): string[] {
  if (!json) {
    return ["(no shipping address recorded on the order)"];
  }
  try {
    const parsed: unknown = JSON.parse(json);
    const lines: string[] = [];
    flattenShipping("", parsed, 0, lines);
    return lines.length > 0 ? lines : ["(shipping address was blank)"];
  } catch {
    return [json];
  }
}

/** Email a purchase order to its supplier and mark the PO sent. */
export async function sendSupplierPoAction(formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = poIdInputSchema.safeParse({
      po_id: firstField(formData, ["po_id", "purchase_order_id", "id"]),
    });
    if (!parsed.success) {
      return { error: firstIssueMessage(parsed.error.issues) };
    }
    const db = await getDb();
    const po = await firstRow<PoHeaderRow>(
      db
        .prepare(
          `SELECT po.id, po.supplier_id, po.status, po.created_at, po.sent_at,
                  s.name AS supplier_name, s.email AS supplier_email
           FROM purchase_orders po
           JOIN suppliers s ON s.id = po.supplier_id
           WHERE po.id = ?`,
        )
        .bind(parsed.data.po_id),
    );
    if (!po) {
      return { error: "That purchase order no longer exists." };
    }
    if (!po.supplier_email.trim()) {
      return {
        error: `Supplier "${po.supplier_name}" has no email address. Add one under Suppliers first.`,
      };
    }
    const items = await allRows<PoItemRow>(
      db
        .prepare(
          `SELECT oi.sku, oi.title, pi.qty, o.id AS order_id, o.email AS order_email, o.shipping_json
           FROM po_items pi
           JOIN order_items oi ON oi.id = pi.order_item_id
           JOIN orders o ON o.id = oi.order_id
           WHERE pi.po_id = ?
           ORDER BY oi.title`,
        )
        .bind(po.id),
    );
    if (items.length === 0) {
      return { error: "This purchase order has no items, so there is nothing to send." };
    }

    const settings = await readSettings(db);
    const env = await getEnv();
    const fromEmail = settings.from_email.trim() || settings.owner_email.trim();
    if (!fromEmail) {
      return {
        error: "Set a from email (or owner email) under Settings before emailing a supplier.",
      };
    }

    const orderIds = [...new Set(items.map((item) => item.order_id))];
    const lines: string[] = [
      `Purchase order for ${po.supplier_name}`,
      `PO id: ${po.id}`,
      "",
      "Please supply:",
    ];
    for (const item of items) {
      lines.push(`  ${item.qty} x ${item.sku} — ${item.title}`);
    }
    lines.push("", "Ship to:");
    const seenOrders = new Set<string>();
    for (const item of items) {
      if (seenOrders.has(item.order_id)) {
        continue;
      }
      seenOrders.add(item.order_id);
      lines.push(`Order ${item.order_id} (buyer ${item.order_email}):`);
      for (const line of shippingLines(item.shipping_json)) {
        lines.push(`  ${line}`);
      }
    }
    lines.push(
      "",
      "Reply to this email to confirm you can fulfil, with your lead time.",
      "— Patriotronix",
    );

    const result = await sendEmail(env, fromEmail, {
      to: po.supplier_email.trim(),
      subject: `Patriotronix purchase order ${po.id}`,
      text: lines.join("\n"),
    });
    if (!result.sent) {
      return {
        error: `Email was not sent: ${result.error ?? "Resend did not accept the message."} The purchase order was not marked sent.`,
      };
    }

    const now = Date.now();
    const statements: D1PreparedStatement[] = [
      db
        .prepare("UPDATE purchase_orders SET status = 'sent', sent_at = ? WHERE id = ?")
        .bind(now, po.id),
    ];
    for (const orderId of orderIds) {
      statements.push(
        db.prepare("UPDATE orders SET supplier_po_id = ? WHERE id = ?").bind(po.id, orderId),
      );
    }
    await db.batch(statements);

    revalidatePath("/admin/orders");
    for (const orderId of orderIds) {
      revalidatePath(`/admin/orders/${orderId}`);
    }
    revalidatePath("/admin");
    return { ok: `Purchase order emailed to ${po.supplier_email.trim()}.` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}
