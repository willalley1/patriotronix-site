import { isPlaceholder, type StoreEnv } from "@/lib/store/env";
import type {
  SupplierAdapter,
  SupplierAdapterKind,
  SupplierConfigFieldDescriptor,
} from "./types";

const BASE_URL_OVERRIDE_FIELD: SupplierConfigFieldDescriptor = {
  key: "base_url_override",
  label: "Base URL Override",
  type: "string",
  defaultValue: "",
  helpText: "Optional HTTPS base URL override for proxy or testing. Leave empty for default.",
};

function autoFulfillField(defaultValue: boolean): SupplierConfigFieldDescriptor {
  return {
    key: "auto_fulfill",
    label: "Auto-Fulfill Paid Orders",
    type: "boolean",
    defaultValue,
    helpText:
      "When enabled, paid orders submit automatically; otherwise they wait in awaiting_approval.",
  };
}

function markupPercentField(defaultValue: number): SupplierConfigFieldDescriptor {
  return {
    key: "markup_percent",
    label: "Suggested Retail Markup (%)",
    type: "number",
    defaultValue,
    helpText: "Markup percentage over supplier cost used for suggested retail price on import.",
  };
}

function sandboxField(defaultValue: boolean): SupplierConfigFieldDescriptor {
  return {
    key: "sandbox",
    label: "Sandbox / Test Mode",
    type: "boolean",
    defaultValue,
    helpText: "Route requests to the supplier sandbox environment when supported.",
  };
}

/** Canonical configSchema descriptors per adapter_kind (docs/supplier-adapters.md §4.2). */
export const SUPPLIER_CONFIG_SCHEMAS: Record<
  SupplierAdapterKind,
  readonly SupplierConfigFieldDescriptor[]
> = {
  manual: [
    autoFulfillField(false),
    {
      key: "origin_warehouse_note",
      label: "Origin Warehouse Note",
      type: "string",
      defaultValue: "",
      helpText: "Operator note shown on the PO / fulfillment card.",
    },
    BASE_URL_OVERRIDE_FIELD,
  ],
  "digital-r2": [
    autoFulfillField(true),
    {
      key: "download_ttl_hours",
      label: "Download Link TTL (hours)",
      type: "number",
      defaultValue: 72,
      helpText: "Signed download link validity window in hours.",
    },
    {
      key: "max_downloads",
      label: "Max Downloads per Entitlement",
      type: "number",
      defaultValue: 5,
      helpText: "Maximum number of downloads permitted per entitlement.",
    },
    BASE_URL_OVERRIDE_FIELD,
  ],
  printful: [
    autoFulfillField(true),
    markupPercentField(40),
    {
      key: "store_id",
      label: "Printful Store ID",
      type: "string",
      defaultValue: "",
      helpText:
        "Optional store ID override sent as X-PF-Store-Id (falls back to PRINTFUL_STORE_ID env var).",
    },
    sandboxField(false),
    BASE_URL_OVERRIDE_FIELD,
  ],
  printify: [
    autoFulfillField(true),
    markupPercentField(40),
    {
      key: "shop_id",
      label: "Printify Shop ID",
      type: "string",
      defaultValue: "",
      helpText: "Vendor store/shop identifier required for Printify API calls.",
    },
    BASE_URL_OVERRIDE_FIELD,
  ],
  prodigi: [
    autoFulfillField(true),
    sandboxField(true),
    markupPercentField(40),
    BASE_URL_OVERRIDE_FIELD,
  ],
  mouser: [
    autoFulfillField(false),
    markupPercentField(25),
    BASE_URL_OVERRIDE_FIELD,
  ],
  cjdropshipping: [
    autoFulfillField(false),
    sandboxField(false),
    markupPercentField(45),
    {
      key: "us_warehouse_only",
      label: "US Warehouse Only",
      type: "boolean",
      defaultValue: true,
      helpText: "Restrict catalog lookup, availability, and fulfillment to US-stocked warehouses.",
    },
    BASE_URL_OVERRIDE_FIELD,
  ],
};

export function getConfigSchemaForKind(
  kind: SupplierAdapterKind,
): readonly SupplierConfigFieldDescriptor[] {
  return SUPPLIER_CONFIG_SCHEMAS[kind];
}

export function getDefaultConfigForKind(kind: SupplierAdapterKind): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  for (const field of SUPPLIER_CONFIG_SCHEMAS[kind]) {
    defaults[field.key] = field.defaultValue;
  }
  return defaults;
}

/** Safely parse `suppliers.config_json`, returning `{}` on invalid or non-object JSON. */
export function parseSupplierConfigJson(raw: string | null | undefined): Record<string, unknown> {
  if (!raw || raw.trim().length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function coerceFieldValue(
  field: SupplierConfigFieldDescriptor,
  raw: unknown,
): boolean | string | number {
  if (raw === undefined || raw === null) {
    return field.defaultValue;
  }
  switch (field.type) {
    case "boolean": {
      if (typeof raw === "boolean") {
        return raw;
      }
      if (typeof raw === "number") {
        return raw !== 0;
      }
      if (typeof raw === "string") {
        const normalized = raw.trim().toLowerCase();
        if (normalized === "true" || normalized === "1" || normalized === "on" || normalized === "yes") {
          return true;
        }
        if (normalized === "false" || normalized === "0" || normalized === "off" || normalized === "no" || normalized === "") {
          return false;
        }
      }
      return Boolean(field.defaultValue);
    }
    case "number": {
      const num = typeof raw === "number" ? raw : Number(String(raw).trim());
      return Number.isFinite(num) ? num : Number(field.defaultValue);
    }
    case "select": {
      const str = String(raw).trim();
      if (field.options && field.options.some((opt) => opt.value === str)) {
        return str;
      }
      return field.defaultValue;
    }
    case "string": {
      return String(raw).trim();
    }
  }
}

/**
 * Merge `adapter.defaultConfig` with `rawJson`, coercing every schema field to
 * its declared type so runtime handlers always receive typed operational flags.
 */
export function mergeAdapterConfig(
  adapter: SupplierAdapter,
  rawJson: string | null | undefined,
): Record<string, unknown> {
  const parsed = parseSupplierConfigJson(rawJson);
  const merged: Record<string, unknown> = { ...adapter.defaultConfig };

  for (const field of adapter.configSchema) {
    const candidate = Object.prototype.hasOwnProperty.call(parsed, field.key)
      ? parsed[field.key]
      : merged[field.key];
    merged[field.key] = coerceFieldValue(field, candidate);
  }

  return merged;
}

/**
 * Validate and coerce an admin `/admin/suppliers` `FormData` submission
 * against `adapter.configSchema`. Unchecked HTML checkboxes are absent from
 * `FormData` and coerce to `false`.
 */
export function coerceConfigFromFormData(
  adapter: SupplierAdapter,
  formData: FormData,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...adapter.defaultConfig };

  for (const field of adapter.configSchema) {
    const raw = formData.get(field.key);
    if (field.type === "boolean") {
      if (raw === null) {
        result[field.key] = false;
      } else {
        result[field.key] = coerceFieldValue(field, raw);
      }
      continue;
    }
    if (raw === null) {
      result[field.key] = field.defaultValue;
      continue;
    }
    result[field.key] = coerceFieldValue(field, typeof raw === "string" ? raw : String(raw));
  }

  return result;
}

/**
 * Return ONLY configured/missing boolean status for each secret env key on
 * `adapter.secretEnvKeys`. Never exposes or serializes secret values.
 */
export function getSecretStatuses(
  adapter: SupplierAdapter,
  env: StoreEnv,
): Array<{ key: keyof StoreEnv; configured: boolean }> {
  return adapter.secretEnvKeys.map((key) => {
    const value = env[key];
    const configured = typeof value === "string" ? !isPlaceholder(value) : false;
    return { key, configured };
  });
}
