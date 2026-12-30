import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Blog posts are Markdown files in `content/blog/`, one file per entry.
 * Publishing = add a file, open a PR, merge. Frontmatter is a small
 * key: value block; the body uses the Markdown subset rendered below
 * (headings, paragraphs, lists, links, bold, inline code, blockquotes).
 * Raw HTML in a post is escaped, never rendered.
 */

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  date: string; // ISO yyyy-mm-dd
  author: string;
  tags: string[];
  body: string;
};

const BLOG_DIR = path.join(process.cwd(), "content", "blog");

export function parsePost(slug: string, raw: string): BlogPost {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`content/blog/${slug}.md: missing frontmatter`);
  const meta: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const key of ["title", "description", "date"]) {
    if (!meta[key]) throw new Error(`content/blog/${slug}.md: missing ${key}`);
  }
  return {
    slug,
    title: meta.title,
    description: meta.description,
    date: meta.date,
    author: meta.author ?? "Will Alley",
    tags: (meta.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
    body: match[2].trim(),
  };
}

export function listPosts(): BlogPost[] {
  return readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .map((f) => parsePost(f.replace(/\.md$/, ""), readFileSync(path.join(BLOG_DIR, f), "utf8")))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getPost(slug: string): BlogPost | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  try {
    return parsePost(slug, readFileSync(path.join(BLOG_DIR, `${slug}.md`), "utf8"));
  } catch {
    return null;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function inline(s: string): string {
  return escapeHtml(s)
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

/** Render the supported Markdown subset to HTML. Input is escaped first. */
export function renderMarkdown(md: string): string {
  const out: string[] = [];
  let list: string[] | null = null;
  const flushList = () => {
    if (list) { out.push(`<ul>${list.map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`); list = null; }
  };
  for (const block of md.split(/\n{2,}/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => l.startsWith("- "))) {
      list = lines.map((l) => l.slice(2)); flushList(); continue;
    }
    flushList();
    const text = lines.join(" ");
    if (text.startsWith("## ")) out.push(`<h2>${inline(text.slice(3))}</h2>`);
    else if (text.startsWith("### ")) out.push(`<h3>${inline(text.slice(4))}</h3>`);
    else if (text.startsWith("> ")) out.push(`<blockquote><p>${inline(text.slice(2))}</p></blockquote>`);
    else out.push(`<p>${inline(text)}</p>`);
  }
  flushList();
  return out.join("\n");
}
