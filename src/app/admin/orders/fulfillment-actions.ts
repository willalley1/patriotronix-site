"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/app/admin/actions";
import { AdminAuthError, requireAdmin } from "@/lib/store/admin-auth";
import { getDb } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import {
  approveAndSubmitFulfillment,
  retryFulfillment,
} from "@/lib/suppliers/fulfill";

function strField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function messageOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Check the values and try again.";
}

export async function approveFulfillmentAction(
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const fulfillmentId = strField(formData, "fulfillment_id");
    if (!fulfillmentId) {
      return { error: "Missing fulfillment id." };
    }

    const env = await getEnv();
    const db = await getDb();
    const updated = await approveAndSubmitFulfillment(env, db, fulfillmentId);

    revalidatePath(`/admin/orders/${updated.order_id}`);
    revalidatePath("/admin/orders");

    if (updated.status === "failed") {
      return {
        error: updated.error_message || "Fulfillment submission failed.",
      };
    }
    return {
      ok: `Fulfillment updated to ${updated.status}${updated.external_order_id ? ` (${updated.external_order_id})` : ""}.`,
    };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}

export async function retryFulfillmentAction(
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const fulfillmentId = strField(formData, "fulfillment_id");
    if (!fulfillmentId) {
      return { error: "Missing fulfillment id." };
    }

    const env = await getEnv();
    const db = await getDb();
    const updated = await retryFulfillment(env, db, fulfillmentId);

    revalidatePath(`/admin/orders/${updated.order_id}`);
    revalidatePath("/admin/orders");

    if (updated.status === "failed") {
      return {
        error: updated.error_message || "Fulfillment retry failed.",
      };
    }
    return {
      ok: `Fulfillment retried: ${updated.status}${updated.external_order_id ? ` (${updated.external_order_id})` : ""}.`,
    };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}
