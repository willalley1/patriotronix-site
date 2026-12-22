import { cjdropshippingAdapter } from "./adapters/cjdropshipping";
import { digitalR2Adapter } from "./adapters/digital-r2";
import { manualAdapter } from "./adapters/manual";
import { mouserAdapter } from "./adapters/mouser";
import { printfulAdapter } from "./adapters/printful";
import { printifyAdapter } from "./adapters/printify";
import { prodigiAdapter } from "./adapters/prodigi";
import type { SupplierAdapter, SupplierAdapterKind } from "./types";

const SUPPLIER_ADAPTER_KINDS: readonly SupplierAdapterKind[] = [
  "manual",
  "digital-r2",
  "printful",
  "printify",
  "prodigi",
  "mouser",
  "cjdropshipping",
];

/**
 * Central adapter registry with all 7 Phase 1 adapters registered by default.
 */
const ADAPTER_REGISTRY = new Map<SupplierAdapterKind, SupplierAdapter>([
  [manualAdapter.kind, manualAdapter],
  [digitalR2Adapter.kind, digitalR2Adapter],
  [printfulAdapter.kind, printfulAdapter],
  [printifyAdapter.kind, printifyAdapter],
  [prodigiAdapter.kind, prodigiAdapter],
  [mouserAdapter.kind, mouserAdapter],
  [cjdropshippingAdapter.kind, cjdropshippingAdapter],
]);

export function registerSupplierAdapter(adapter: SupplierAdapter): void {
  ADAPTER_REGISTRY.set(adapter.kind, adapter);
}

export function getSupplierAdapter(kind: SupplierAdapterKind): SupplierAdapter | undefined {
  return ADAPTER_REGISTRY.get(kind);
}

export function listSupplierAdapters(): SupplierAdapter[] {
  return Array.from(ADAPTER_REGISTRY.values());
}

export function isSupplierAdapterKind(value: string): value is SupplierAdapterKind {
  return (SUPPLIER_ADAPTER_KINDS as readonly string[]).includes(value);
}
