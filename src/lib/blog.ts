import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { parsePost, type BlogPost } from "./blog-markdown";
import {
  getPublishedPost as getPublishedPostFromStore,
  listPublishedPosts as listPublishedPostsFromStore,
} from "./blog-store";

export type { BlogPost };
export {
  collectMediaIds,
  escapeHtml,
  isBlogSlug,
  parsePost,
  publicizeMediaUrls,
  renderMarkdown,
  rewriteDraftMediaUrls,
  serializePost,
  slugFromTitle,
} from "./blog-markdown";

/**
 * Seed posts still live as Markdown files in `content/blog/`. Admin and Muse
 * write drafts to D1; publishing flips the D1 row. Public pages merge both,
 * with a published D1 row winning over a seed file of the same slug.
 */

const BLOG_DIR = path.join(process.cwd(), "content", "blog");

export function listPosts(): BlogPost[] {
  return readdirSync(BLOG_DIR)
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .map((file) =>
      parsePost(file.replace(/\.md$/, ""), readFileSync(path.join(BLOG_DIR, file), "utf8")),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getPost(slug: string): BlogPost | null {
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return null;
  }
  try {
    return parsePost(slug, readFileSync(path.join(BLOG_DIR, `${slug}.md`), "utf8"));
  } catch {
    return null;
  }
}

function mergePublished(seed: BlogPost[], stored: BlogPost[]): BlogPost[] {
  const bySlug = new Map<string, BlogPost>();
  for (const post of seed) {
    bySlug.set(post.slug, post);
  }
  for (const post of stored) {
    bySlug.set(post.slug, post);
  }
  return [...bySlug.values()].sort((a, b) => b.date.localeCompare(a.date));
}

function listSeedPostsSafe(): BlogPost[] {
  try {
    return listPosts();
  } catch {
    return [];
  }
}

export async function listPublishedPosts(): Promise<BlogPost[]> {
  const seed = listSeedPostsSafe();
  try {
    const stored = await listPublishedPostsFromStore();
    return mergePublished(seed, stored);
  } catch {
    return seed;
  }
}

export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return null;
  }
  try {
    const stored = await getPublishedPostFromStore(slug);
    if (stored) {
      return stored;
    }
  } catch {
    // D1 may be unavailable during a seed-only render; fall through.
  }
  return getPost(slug);
}
