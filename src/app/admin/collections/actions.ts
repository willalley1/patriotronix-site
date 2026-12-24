"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { AdminAuthError, requireAdmin } from "@/lib/store/admin-auth";
import { firstRow, getDb } from "@/lib/store/db";
import { getCollectionById, getDepartmentById } from "@/lib/store/departments";

export type CollectionActionState = { error?: string; ok?: string };

const collectionInputSchema = z.object({
  id: z.string().trim().optional(),
  handle: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single dashes.")
    .max(120),
  title: z.string().trim().min(1, "A collection needs a title.").max(160),
  description: z.string().trim().max(2000),
  sort: z.coerce.number().int("Sort order must be a whole number.").min(0).max(100000),
  department_id: z.string().trim().max(120).optional(),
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

function isUniqueError(error: unknown): boolean {
  return messageOf(error).toLowerCase().includes("unique");
}

/**
 * Create or update a collection, including which department it belongs to.
 * A collection handle is unique (within its department, and — per the 0001
 * schema — globally). Moving a collection to another department keeps its
 * handle; the legacy /store/collections/{handle} URL keeps working.
 */
export async function saveCollection(formData: FormData): Promise<CollectionActionState> {
  try {
    await requireAdmin();
    const parsed = collectionInputSchema.safeParse({
      id: rawString(formData, "id").trim() || undefined,
      handle: rawString(formData, "handle"),
      title: rawString(formData, "title"),
      description: rawString(formData, "description"),
      sort: rawString(formData, "sort"),
      department_id: rawString(formData, "department_id").trim() || undefined,
    });
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Check the highlighted fields." };
    }
    const input = parsed.data;
    const db = await getDb();

    if (input.department_id) {
      const department = await getDepartmentById(db, input.department_id);
      if (!department) {
        return { error: "That department no longer exists. Reload this page." };
      }
    }

    let collectionId = input.id;
    if (collectionId) {
      const existing = await getCollectionById(db, collectionId);
      if (!existing) {
        return { error: "That collection no longer exists. Reload the collections page." };
      }
    } else {
      collectionId = `col_${crypto.randomUUID()}`;
    }

    const handleOwner = await firstRow<{ id: string }>(
      db
        .prepare("SELECT id FROM collections WHERE handle = ? AND id <> ?")
        .bind(input.handle, collectionId),
    );
    if (handleOwner) {
      return { error: `Handle "${input.handle}" is already used by another collection.` };
    }

    try {
      if (input.id) {
        await db
          .prepare(
            `UPDATE collections SET handle = ?, title = ?, description = ?, sort = ?,
               department_id = ? WHERE id = ?`,
          )
          .bind(
            input.handle,
            input.title,
            input.description,
            input.sort,
            input.department_id ?? null,
            collectionId,
          )
          .run();
      } else {
        await db
          .prepare(
            `INSERT INTO collections (id, handle, title, description, sort, department_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            collectionId,
            input.handle,
            input.title,
            input.description,
            input.sort,
            input.department_id ?? null,
          )
          .run();
      }
    } catch (error) {
      if (isUniqueError(error)) {
        return {
          error:
            "That handle is already in use in this department. Change it and save again — nothing was written.",
        };
      }
      throw error;
    }

    revalidatePath("/admin/collections");
    revalidatePath(`/admin/collections/${collectionId}`);
    revalidatePath("/admin/departments");
    revalidatePath("/admin");
    revalidatePath("/store");
    revalidatePath(`/store/collections/${input.handle}`);
    return { ok: `Collection "${input.title}" saved.` };
  } catch (error) {
    if (error instanceof AdminAuthError) {
      throw error;
    }
    if (isUniqueError(error)) {
      return {
        error:
          "That handle is already in use in this department. Change it and save again — nothing was written.",
      };
    }
    return { error: messageOf(error) };
  }
}
