import { NextResponse } from "next/server";

import { BlogAuthError, getBlogActor, musePublishAllowed, type BlogActor } from "./blog-auth";
import { blogPostInputSchema } from "./blog-input";
import { collectMediaIds, isBlogSlug } from "./blog-markdown";
import { BlogMediaError, storeBlogUpload } from "./blog-media";
import {
  getAdminPost,
  listAdminPosts,
  markMediaPublic,
  publishPost,
  upsertDraft,
  writeAudit,
  type BlogPostRecord,
} from "./blog-store";
import { getDb } from "./store/db";
import { getEnv } from "./store/env";
import { consumeRateLimit, rateBucketForIp } from "./store/rate-limit";

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function errorJson(message: string, status: number): NextResponse {
  return json({ error: message }, status);
}

function clientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

export async function guardBlogRequest(
  request: Request,
  bucketPrefix: string,
  limit: number,
): Promise<{ actor: BlogActor } | NextResponse> {
  const actor = await getBlogActor(request);
  if (!actor) {
    return errorJson("Authentication is required.", 401);
  }
  try {
    const db = await getDb();
    const bucket = await rateBucketForIp(`${bucketPrefix}:${actor.via}`, clientIp(request));
    const allowed = await consumeRateLimit(db, bucket, limit, 60_000);
    if (!allowed) {
      return errorJson("Too many requests.", 429);
    }
  } catch {
    return errorJson("Rate limit store is unavailable.", 503);
  }
  return { actor };
}

function publicPost(record: BlogPostRecord) {
  return {
    slug: record.slug,
    title: record.title,
    description: record.description,
    date: record.date,
    author: record.author,
    tags: record.tags,
    cover: record.cover,
    body: record.body,
    status: record.status,
    created_at: record.created_at,
    updated_at: record.updated_at,
    published_at: record.published_at,
    created_by: record.created_by,
    updated_by: record.updated_by,
    published_by: record.published_by,
  };
}

export async function handleListPosts(request: Request): Promise<NextResponse> {
  const guarded = await guardBlogRequest(request, "blog-list", 60);
  if (guarded instanceof NextResponse) {
    return guarded;
  }
  const posts = await listAdminPosts();
  return json({ posts: posts.map(publicPost) });
}

export async function handleCreatePost(request: Request): Promise<NextResponse> {
  const guarded = await guardBlogRequest(request, "blog-write", 30);
  if (guarded instanceof NextResponse) {
    return guarded;
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorJson("JSON body is required.", 400);
  }
  const parsed = blogPostInputSchema.safeParse(body);
  if (!parsed.success) {
    return errorJson(parsed.error.issues[0]?.message ?? "Invalid post.", 400);
  }
  const existing = await getAdminPost(parsed.data.slug);
  if (existing) {
    return errorJson("A post with that slug already exists.", 409);
  }
  const saved = await upsertDraft(parsed.data, guarded.actor.email);
  await writeAudit(guarded.actor.email, "create_draft", saved.slug, guarded.actor.via);
  return json({ post: publicPost(saved) }, 201);
}

export async function handleUpdatePost(request: Request, slug: string): Promise<NextResponse> {
  const guarded = await guardBlogRequest(request, "blog-write", 30);
  if (guarded instanceof NextResponse) {
    return guarded;
  }
  if (!isBlogSlug(slug)) {
    return errorJson("Invalid slug.", 400);
  }
  const existing = await getAdminPost(slug);
  if (!existing) {
    return errorJson("Post not found.", 404);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorJson("JSON body is required.", 400);
  }
  const parsed = blogPostInputSchema.safeParse({ ...(body as object), slug });
  if (!parsed.success) {
    return errorJson(parsed.error.issues[0]?.message ?? "Invalid post.", 400);
  }
  const saved = await upsertDraft({ ...parsed.data, slug }, guarded.actor.email);
  await writeAudit(guarded.actor.email, "update", slug, guarded.actor.via);
  return json({ post: publicPost(saved) });
}

export async function handlePublishPost(request: Request, slug: string): Promise<NextResponse> {
  const guarded = await guardBlogRequest(request, "blog-publish", 20);
  if (guarded instanceof NextResponse) {
    return guarded;
  }
  if (!isBlogSlug(slug)) {
    return errorJson("Invalid slug.", 400);
  }
  if (guarded.actor.via === "muse") {
    const env = await getEnv();
    if (!musePublishAllowed(env)) {
      return errorJson("Muse can draft. Will publishes from /admin/blog.", 403);
    }
  }
  const existing = await getAdminPost(slug);
  if (!existing) {
    return errorJson("Post not found.", 404);
  }
  const published = await publishPost(slug, guarded.actor.email);
  await markMediaPublic(collectMediaIds(published.body, published.cover), slug);
  await writeAudit(guarded.actor.email, "publish", slug, guarded.actor.via);
  return json({ post: publicPost(published) });
}

export async function handleMediaUpload(request: Request): Promise<NextResponse> {
  const guarded = await guardBlogRequest(request, "blog-media", 20);
  if (guarded instanceof NextResponse) {
    return guarded;
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorJson("Multipart form data is required.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return errorJson("file is required.", 400);
  }
  const alt = typeof form.get("alt") === "string" ? String(form.get("alt")) : "";
  const caption = typeof form.get("caption") === "string" ? String(form.get("caption")) : "";
  const postSlug = typeof form.get("post_slug") === "string" ? String(form.get("post_slug")) : null;
  try {
    const uploaded = await storeBlogUpload({
      bytes: new Uint8Array(await file.arrayBuffer()),
      actor: guarded.actor.email,
      alt,
      caption,
      postSlug,
    });
    await writeAudit(guarded.actor.email, "upload", uploaded.id, uploaded.kind);
    return json(uploaded, 201);
  } catch (error) {
    if (error instanceof BlogMediaError) {
      return errorJson(error.message, 400);
    }
    return errorJson("Upload failed.", 500);
  }
}

export { BlogAuthError };
