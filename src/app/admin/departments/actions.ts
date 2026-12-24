"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { AdminAuthError, requireAdmin } from "@/lib/store/admin-auth";
import { getDb } from "@/lib/store/db";
import { countActiveProductsInDepartment, getDepartmentById } from "@/lib/store/departments";

export type DepartmentActionState = { error?: string; ok?: string };

const departmentInputSchema = z.object({
  id: z.string().trim().min(1, "Missing department."),
  title: z.string().trim().min(1, "A department needs a title.").max(120),
  description: z.string().trim().max(2000),
  sort: z.coerce.number().int("Sort order must be a whole number.").min(0).max(10000),
  status: z.enum(["hidden", "active"], { message: "Choose hidden or active." }),
});

function rawString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function messageOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Check the values and try again.";
}

/**
 * Save a department's title, description, sort order and visibility. The
 * handle is deliberately not editable: department URLs are never renamed
 * once live (docs/store-departments.md §1).
 */
export async function saveDepartment(formData: FormData): Promise<DepartmentActionState> {
  try {
    await requireAdmin();
    const parsed = departmentInputSchema.safeParse({
      id: rawString(formData, "id").trim(),
      title: rawString(formData, "title"),
      description: rawString(formData, "description"),
      sort: rawString(formData, "sort"),
      status: rawString(formData, "status").trim(),
    });
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Check the highlighted fields." };
    }
    const db = await getDb();
    const existing = await getDepartmentById(db, parsed.data.id);
    if (!existing) {
      return { error: "That department no longer exists. Reload the departments page." };
    }
    await db
      .prepare(
        "UPDATE departments SET title = ?, description = ?, sort = ?, status = ? WHERE id = ?",
      )
      .bind(
        parsed.data.title,
        parsed.data.description,
        parsed.data.sort,
        parsed.data.status,
        parsed.data.id,
      )
      .run();

    revalidatePath("/admin/departments");
    revalidatePath("/admin");
    revalidatePath("/store");

    const productCount = await countActiveProductsInDepartment(db, parsed.data.id);
    const listedNote =
      parsed.data.status === "active"
        ? productCount > 0
          ? " It is listed on the storefront."
          : " It will be listed on the storefront once it holds an active product."
        : " It is hidden from the storefront.";
    return { ok: `Department "${parsed.data.title}" saved.${listedNote}` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    return { error: messageOf(error) };
  }
}
