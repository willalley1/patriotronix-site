import { allRows, firstRow, getDb } from "./store/db";
import type { BlogPost } from "./blog-markdown";
import { isBlogSlug, publicizeMediaUrls } from "./blog-markdown";

export type BlogPostStatus = "draft" | "published";

export type BlogPostRecord = BlogPost & {
  status: BlogPostStatus;
  created_at: number;
  updated_at: number;
  published_at: number | null;
  created_by: string;
  updated_by: string;
  published_by: string | null;
};

type BlogPostRow = {
  slug: string;
  title: string;
  description: string;
  date: string;
  author: string;
  tags: string;
  cover_url: string;
  body: string;
  status: BlogPostStatus;
  created_at: number;
  updated_at: number;
  published_at: number | null;
  created_by: string;
  updated_by: string;
  published_by: string | null;
};

export type BlogMediaRecord = {
  id: string;
  kind: "image" | "video" | "audio";
  mime: string;
  ext: string;
  bytes: number;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string;
  visibility: "draft" | "public";
  post_slug: string | null;
  uploaded_by: string;
  created_at: number;
  variants_json: string;
};

export type BlogAuditRecord = {
  id: string;
  at: number;
  actor: string;
  action: string;
  target: string;
  detail: string;
};

function tagsFromRow(tags: string): string[] {
  return tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function toPost(row: BlogPostRow): BlogPostRecord {
  return {
    slug: row.slug,
    title: row.title,
    description: row.description,
    date: row.date,
    author: row.author,
    tags: tagsFromRow(row.tags),
    body: row.body,
    cover: row.cover_url,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    published_at: row.published_at,
    created_by: row.created_by,
    updated_by: row.updated_by,
    published_by: row.published_by,
  };
}

function asPublicPost(row: BlogPostRow): BlogPost {
  const post = toPost(row);
  return {
    slug: post.slug,
    title: post.title,
    description: post.description,
    date: post.date,
    author: post.author,
    tags: post.tags,
    body: post.body,
    cover: post.cover,
  };
}

export async function listPublishedPosts(): Promise<BlogPost[]> {
  const db = await getDb();
  const rows = await allRows<BlogPostRow>(
    db.prepare("SELECT * FROM blog_posts WHERE status = 'published' ORDER BY date DESC, slug ASC"),
  );
  return rows.map(asPublicPost);
}

export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
  if (!isBlogSlug(slug)) {
    return null;
  }
  const db = await getDb();
  const row = await firstRow<BlogPostRow>(
    db.prepare("SELECT * FROM blog_posts WHERE slug = ? AND status = 'published'").bind(slug),
  );
  return row ? asPublicPost(row) : null;
}

export async function listAdminPosts(): Promise<BlogPostRecord[]> {
  const db = await getDb();
  const rows = await allRows<BlogPostRow>(
    db.prepare("SELECT * FROM blog_posts ORDER BY updated_at DESC, slug ASC"),
  );
  return rows.map(toPost);
}

export async function getAdminPost(slug: string): Promise<BlogPostRecord | null> {
  if (!isBlogSlug(slug)) {
    return null;
  }
  const db = await getDb();
  const row = await firstRow<BlogPostRow>(db.prepare("SELECT * FROM blog_posts WHERE slug = ?").bind(slug));
  return row ? toPost(row) : null;
}

export type BlogPostInput = {
  slug: string;
  title: string;
  description: string;
  date: string;
  author: string;
  tags: string[];
  cover: string;
  body: string;
};

export async function upsertDraft(
  input: BlogPostInput,
  actor: string,
  now = Date.now(),
): Promise<BlogPostRecord> {
  const db = await getDb();
  const existing = await getAdminPost(input.slug);
  const tags = input.tags.join(", ");
  const cover = publicizeMediaUrls(input.cover);
  const body = publicizeMediaUrls(input.body);
  if (existing) {
    const status = existing.status;
    await db
      .prepare(
        `UPDATE blog_posts SET title = ?, description = ?, date = ?, author = ?, tags = ?,
           cover_url = ?, body = ?, updated_at = ?, updated_by = ? WHERE slug = ?`,
      )
      .bind(
        input.title,
        input.description,
        input.date,
        input.author,
        tags,
        cover,
        body,
        now,
        actor,
        input.slug,
      )
      .run();
    const updated = await getAdminPost(input.slug);
    if (!updated) {
      throw new Error("Draft update did not persist.");
    }
    return { ...updated, status };
  }
  await db
    .prepare(
      `INSERT INTO blog_posts (
         slug, title, description, date, author, tags, cover_url, body, status,
         created_at, updated_at, published_at, created_by, updated_by, published_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, NULL, ?, ?, NULL)`,
    )
    .bind(
      input.slug,
      input.title,
      input.description,
      input.date,
      input.author,
      tags,
      cover,
      body,
      now,
      now,
      actor,
      actor,
    )
    .run();
  const created = await getAdminPost(input.slug);
  if (!created) {
    throw new Error("Draft insert did not persist.");
  }
  return created;
}

export async function publishPost(
  slug: string,
  actor: string,
  now = Date.now(),
): Promise<BlogPostRecord> {
  const db = await getDb();
  const existing = await getAdminPost(slug);
  if (!existing) {
    throw new Error("Post not found.");
  }
  await db
    .prepare(
      `UPDATE blog_posts SET status = 'published', published_at = ?, published_by = ?,
         updated_at = ?, updated_by = ? WHERE slug = ?`,
    )
    .bind(now, actor, now, actor, slug)
    .run();
  const published = await getAdminPost(slug);
  if (!published) {
    throw new Error("Publish did not persist.");
  }
  return published;
}

export async function unpublishPost(
  slug: string,
  actor: string,
  now = Date.now(),
): Promise<BlogPostRecord> {
  const db = await getDb();
  await db
    .prepare(
      `UPDATE blog_posts SET status = 'draft', updated_at = ?, updated_by = ? WHERE slug = ?`,
    )
    .bind(now, actor, slug)
    .run();
  const draft = await getAdminPost(slug);
  if (!draft) {
    throw new Error("Post not found.");
  }
  return draft;
}

export async function insertMedia(record: BlogMediaRecord): Promise<void> {
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO blog_media (
         id, kind, mime, ext, bytes, width, height, alt, caption, visibility,
         post_slug, uploaded_by, created_at, variants_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      record.id,
      record.kind,
      record.mime,
      record.ext,
      record.bytes,
      record.width,
      record.height,
      record.alt,
      record.caption,
      record.visibility,
      record.post_slug,
      record.uploaded_by,
      record.created_at,
      record.variants_json,
    )
    .run();
}

export async function getMedia(id: string): Promise<BlogMediaRecord | null> {
  const db = await getDb();
  return firstRow<BlogMediaRecord>(db.prepare("SELECT * FROM blog_media WHERE id = ?").bind(id));
}

export async function markMediaPublic(ids: string[], postSlug: string): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  const db = await getDb();
  for (const id of ids) {
    await db
      .prepare("UPDATE blog_media SET visibility = 'public', post_slug = ? WHERE id = ?")
      .bind(postSlug, id)
      .run();
  }
}

export async function markMediaDraft(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  const db = await getDb();
  for (const id of ids) {
    await db.prepare("UPDATE blog_media SET visibility = 'draft' WHERE id = ?").bind(id).run();
  }
}

export async function writeAudit(
  actor: string,
  action: string,
  target: string,
  detail = "",
  now = Date.now(),
): Promise<void> {
  const db = await getDb();
  await db
    .prepare("INSERT INTO blog_audit (id, at, actor, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), now, actor, action, target, detail)
    .run();
}

export async function listAudit(limit = 50): Promise<BlogAuditRecord[]> {
  const db = await getDb();
  return allRows<BlogAuditRecord>(
    db.prepare("SELECT * FROM blog_audit ORDER BY at DESC LIMIT ?").bind(limit),
  );
}
