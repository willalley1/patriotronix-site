"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/store/admin-auth";
import { blogPostInputSchema } from "@/lib/blog-input";
import { collectMediaIds } from "@/lib/blog-markdown";
import {
  getAdminPost,
  markMediaDraft,
  markMediaPublic,
  publishPost,
  unpublishPost,
  upsertDraft,
  writeAudit,
} from "@/lib/blog-store";
import { getPost } from "@/lib/blog";

export type BlogActionState = { error?: string; ok?: string; slug?: string };

function revalidateBlog(slug: string) {
  revalidatePath("/blog");
  revalidatePath(`/blog/${slug}`);
  revalidatePath("/blog/rss.xml");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/blog");
  revalidatePath(`/admin/blog/${slug}`);
}

export async function saveBlogPost(formData: FormData): Promise<BlogActionState> {
  const identity = await requireAdmin();
  const parsed = blogPostInputSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    date: formData.get("date"),
    author: formData.get("author") || "Will Alley",
    tags: formData.get("tags"),
    cover: formData.get("cover") || "",
    body: formData.get("body") || "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid post." };
  }
  const saved = await upsertDraft(parsed.data, identity.email);
  await writeAudit(identity.email, "save", saved.slug, identity.via);
  revalidateBlog(saved.slug);
  return { ok: "Draft saved.", slug: saved.slug };
}

export async function publishBlogPost(formData: FormData): Promise<BlogActionState> {
  const identity = await requireAdmin();
  const slug = String(formData.get("slug") ?? "");
  const existing = (await getAdminPost(slug)) ?? null;
  if (!existing) {
    const seed = getPost(slug);
    if (!seed) {
      return { error: "Save the draft before publishing." };
    }
    await upsertDraft(seed, identity.email);
  }
  const published = await publishPost(slug, identity.email);
  await markMediaPublic(collectMediaIds(published.body, published.cover), slug);
  await writeAudit(identity.email, "publish", slug, identity.via);
  revalidateBlog(slug);
  return { ok: "Published.", slug };
}

export async function unpublishBlogPost(formData: FormData): Promise<BlogActionState> {
  const identity = await requireAdmin();
  const slug = String(formData.get("slug") ?? "");
  const existing = await getAdminPost(slug);
  if (!existing) {
    return { error: "Post not found." };
  }
  await unpublishPost(slug, identity.email);
  await markMediaDraft(collectMediaIds(existing.body, existing.cover));
  await writeAudit(identity.email, "unpublish", slug, identity.via);
  revalidateBlog(slug);
  return { ok: "Unpublished. The entry is a draft again.", slug };
}
