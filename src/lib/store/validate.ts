import { z } from "zod";

export const specInputSchema = z.object({
  name: z.string().trim().min(1, "A spec needs a name.").max(64),
  value: z.string().trim().max(300),
});

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const variantInputSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(1, "Every variant needs a SKU.").max(64),
  title: z.string().trim().min(1).max(120),
  price: z.string(),
  cost: z.string(),
  stock: z.coerce.number().int().min(0),
  weight_g: z.coerce.number().int().min(0),
  fulfilment: z.enum(["self", "supplier"]),
  supplier_id: z.string().trim().optional().nullable(),
  supplier_sku: z.string().trim().max(240).optional().nullable(),
  is_digital: z.boolean().optional().default(false),
  active: z.boolean().default(true),
});

export const productInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "A product needs a title.").max(160),
  handle: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single dashes.")
    .max(120),
  brand: z.string().trim().max(80),
  description: z.string().trim().max(20000),
  status: z.enum(["draft", "active", "archived"]),
  specs: z.array(specInputSchema).max(60),
  collections: z.array(z.string()).max(20),
  variants: z.array(variantInputSchema).min(1, "Add at least one variant.").max(50),
  box_contents: optionalText(4000),
  compatibility_notes: optionalText(4000),
  country_of_origin: optionalText(120),
  hs_code: optionalText(40),
  featured: z.boolean().optional().default(false),
});

export type ProductInput = z.infer<typeof productInputSchema>;

export type ProductDataIssue = { field: string; message: string };

/**
 * Full data standard required before a product can be Active. Returns one
 * issue per missing requirement so the admin can list them all.
 */
export function activeProductIssues(input: {
  description: string;
  specs: unknown[];
  imageCount: number;
  datasheetKey: string | null;
  box_contents: string;
  compatibility_notes: string;
  country_of_origin: string;
  hs_code: string;
  variants: Array<{ weight_g: number; active?: boolean; is_digital?: boolean }>;
}): ProductDataIssue[] {
  const issues: ProductDataIssue[] = [];
  if (input.description.trim().length < 40) {
    issues.push({
      field: "description",
      message: "Add a product description (at least 40 characters).",
    });
  }
  if (input.specs.length < 5) {
    issues.push({ field: "specs", message: "Add at least 5 specifications." });
  }
  if (input.imageCount < 3) {
    issues.push({ field: "media", message: "Add at least 3 images." });
  }
  if (!input.datasheetKey) {
    issues.push({ field: "datasheet", message: "Upload a datasheet PDF." });
  }
  if (
    input.variants.length === 0 ||
    input.variants.some((variant) => !variant.is_digital && variant.weight_g <= 0)
  ) {
    issues.push({
      field: "variants",
      message: "Every physical variant needs a shipping weight in grams.",
    });
  }
  if (!input.box_contents.trim()) {
    issues.push({ field: "box_contents", message: "List what is in the box." });
  }
  if (!input.compatibility_notes.trim()) {
    issues.push({ field: "compatibility_notes", message: "Add compatibility notes." });
  }
  if (!input.country_of_origin.trim()) {
    issues.push({ field: "country_of_origin", message: "Add the country of origin." });
  }
  if (!input.hs_code.trim()) {
    issues.push({ field: "hs_code", message: "Add the HS code." });
  }
  return issues;
}

export const inventoryAdjustSchema = z.object({
  variant_id: z.string().min(1),
  delta: z.coerce
    .number()
    .int()
    .refine((value) => value !== 0, "Enter a non-zero change.")
    .refine((value) => Math.abs(value) <= 100000, "Adjust by at most 100,000 units at a time."),
  reason: z.string().trim().min(3, "Say why the stock changed.").max(200),
});

export const supplierInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().max(254),
  lead_time_days: z.coerce.number().int().min(0).max(365),
  notes: z.string().trim().max(2000),
});

export const discountInputSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,32}$/, "2-32 letters, digits, dash or underscore."),
  kind: z.enum(["percent", "fixed"]),
  value: z.coerce.number().int().positive(),
  min_subtotal_cents: z.coerce.number().int().min(0),
  max_uses: z.coerce.number().int().positive().optional(),
});

export const shippingRateInputSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1).max(80),
  rate_cents: z.coerce.number().int().min(0),
  min_weight_g: z.coerce.number().int().min(0),
  max_weight_g: z.coerce.number().int().min(1),
  active: z.boolean().default(true),
});

export const settingsInputSchema = z.object({
  checkout_enabled: z.boolean(),
  owner_email: z.string().trim().max(254),
  from_email: z.string().trim().max(254),
  store_notice: z.string().trim().max(500),
  tax_code: z.string().trim().max(40),
});

export const notifyInputSchema = z.object({
  variant_id: z.string().trim().min(1),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  turnstile_token: z.string().max(4096).optional().default(""),
});

export const cartItemInputSchema = z.object({
  variant_id: z.string().trim().min(1),
  qty: z.coerce.number().int().min(1).max(99),
});

export const discountCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(40)
  .refine((value) => /^[A-Z0-9_-]+$/.test(value), "Use letters, numbers, hyphens and underscores.");

export function parseJsonArray(raw: FormDataEntryValue | null): unknown[] {
  if (typeof raw !== "string" || !raw.trim()) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}
