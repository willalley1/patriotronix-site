/**
 * Markdown parse and render for blog posts. No filesystem access, so the
 * admin live preview and the public pages share one renderer.
 * Raw HTML is escaped first and never rendered.
 */

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  date: string; // ISO yyyy-mm-dd
  author: string;
  tags: string[];
  body: string;
  cover: string;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_HREF_RE = /^(https?:\/\/[^\s]+|\/[^\s]*)$/;
const MEDIA_PATH_RE = /^\/(?:media\/blog|admin\/blog\/media)\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9._-]+)$/;
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_RE = /^[0-9]{6,12}$/;

export function isBlogSlug(value: string): boolean {
  return SLUG_RE.test(value);
}

export function slugFromTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function parsePost(slug: string, raw: string): BlogPost {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match?.[1] || match[2] === undefined) {
    throw new Error(`content/blog/${slug}.md: missing frontmatter`);
  }
  const meta: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) {
      meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  for (const key of ["title", "description", "date"]) {
    if (!meta[key]) {
      throw new Error(`content/blog/${slug}.md: missing ${key}`);
    }
  }
  return {
    slug,
    title: meta.title ?? "",
    description: meta.description ?? "",
    date: meta.date ?? "",
    author: meta.author ?? "Will Alley",
    tags: (meta.tags ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
    body: match[2].trim(),
    cover: meta.cover ?? "",
  };
}

export function serializePost(post: BlogPost): string {
  const tags = post.tags.join(", ");
  const coverLine = post.cover ? `cover: ${post.cover}\n` : "";
  return (
    `---\n` +
    `title: ${post.title}\n` +
    `description: ${post.description}\n` +
    `date: ${post.date}\n` +
    `author: ${post.author}\n` +
    `tags: ${tags}\n` +
    coverLine +
    `---\n` +
    `${post.body.trim()}\n`
  );
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (!SAFE_HREF_RE.test(href)) {
    return null;
  }
  if (href.startsWith("https://") || href.startsWith("http://") || href.startsWith("/")) {
    return href;
  }
  return null;
}

function inline(source: string): string {
  return escapeHtml(source)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_all, alt, href, caption) =>
      renderImage(String(alt), String(href), caption ? String(caption) : ""),
    )
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function mediaIdFromUrl(url: string): string | null {
  const match = url.match(MEDIA_PATH_RE);
  return match?.[1] ?? null;
}

function imageSrcset(url: string): string {
  const id = mediaIdFromUrl(url);
  if (!id) {
    return "";
  }
  const file = url.split("/").pop() ?? "";
  const ext = file.includes(".") ? (file.split(".").pop() ?? "jpg") : "jpg";
  const prefix = url.startsWith("/admin/") ? "/admin/blog/media" : "/media/blog";
  return (
    ` srcset="${prefix}/${id}/w400.${ext} 400w, ${prefix}/${id}/w800.${ext} 800w, ` +
    `${prefix}/${id}/w1600.${ext} 1600w, ${escapeHtml(url)} 2000w"` +
    ` sizes="(max-width: 720px) 100vw, 680px"`
  );
}

function renderImage(alt: string, href: string, caption: string): string {
  const url = safeHref(href);
  if (!url) {
    return escapeHtml(`![${alt}](${href})`);
  }
  const kind = alt.trim().toLowerCase();
  if (kind === "video") {
    return renderVideo(url, caption);
  }
  if (kind === "audio") {
    return renderAudio(url, caption);
  }
  const captionHtml = caption
    ? `<figcaption>${escapeHtml(caption)}</figcaption>`
    : "";
  return (
    `<figure class="blog-figure">` +
    `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async"${imageSrcset(url)}>` +
    captionHtml +
    `</figure>`
  );
}

function renderVideo(url: string, caption: string): string {
  const captionHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return (
    `<figure class="blog-figure">` +
    `<video controls preload="metadata" playsinline src="${escapeHtml(url)}"></video>` +
    captionHtml +
    `</figure>`
  );
}

function renderAudio(url: string, caption: string): string {
  const captionHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return (
    `<figure class="blog-figure">` +
    `<audio controls preload="metadata" src="${escapeHtml(url)}"></audio>` +
    captionHtml +
    `</figure>`
  );
}

function youtubeId(url: URL): string | null {
  if (url.hostname === "youtu.be") {
    const id = url.pathname.replace(/^\//, "").split("/")[0] ?? "";
    return YOUTUBE_ID_RE.test(id) ? id : null;
  }
  if (url.hostname === "youtube.com" || url.hostname === "www.youtube.com" || url.hostname === "www.youtube-nocookie.com") {
    const id = url.searchParams.get("v") ?? url.pathname.split("/").pop() ?? "";
    return YOUTUBE_ID_RE.test(id) ? id : null;
  }
  return null;
}

function vimeoId(url: URL): string | null {
  if (url.hostname === "vimeo.com" || url.hostname === "www.vimeo.com" || url.hostname === "player.vimeo.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const id = parts[0] === "video" ? (parts[1] ?? "") : (parts[0] ?? "");
    return VIMEO_ID_RE.test(id) ? id : null;
  }
  return null;
}

export function embedSrc(raw: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") {
    return null;
  }
  const yt = youtubeId(parsed);
  if (yt) {
    return `https://www.youtube-nocookie.com/embed/${yt}`;
  }
  const vim = vimeoId(parsed);
  if (vim) {
    return `https://player.vimeo.com/video/${vim}`;
  }
  return null;
}

function renderEmbed(raw: string): string {
  const src = embedSrc(raw);
  if (!src) {
    return `<p>${escapeHtml(raw)}</p>`;
  }
  return (
    `<figure class="blog-figure blog-embed">` +
    `<iframe src="${escapeHtml(src)}" title="Embedded media" loading="lazy" ` +
    `referrerpolicy="strict-origin-when-cross-origin" ` +
    `sandbox="allow-scripts allow-same-origin allow-presentation" allowfullscreen></iframe>` +
    `</figure>`
  );
}

function renderStandaloneMedia(line: string): string | null {
  const image = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
  if (image) {
    return renderImage(image[1] ?? "", image[2] ?? "", image[3] ?? "");
  }
  const video = line.match(/^::video\s+(\S+)(?:\s+"([^"]*)")?$/);
  if (video) {
    const url = safeHref(video[1] ?? "");
    return url ? renderVideo(url, video[2] ?? "") : `<p>${escapeHtml(line)}</p>`;
  }
  const audio = line.match(/^::audio\s+(\S+)(?:\s+"([^"]*)")?$/);
  if (audio) {
    const url = safeHref(audio[1] ?? "");
    return url ? renderAudio(url, audio[2] ?? "") : `<p>${escapeHtml(line)}</p>`;
  }
  const embed = line.match(/^::embed\s+(\S+)$/);
  if (embed) {
    return renderEmbed(embed[1] ?? "");
  }
  return null;
}

/** Render the supported Markdown subset to HTML. Input is escaped first. */
export function renderMarkdown(md: string): string {
  const out: string[] = [];
  let list: string[] | null = null;
  const flushList = () => {
    if (list) {
      out.push(`<ul>${list.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`);
      list = null;
    }
  };
  for (const block of md.split(/\n{2,}/)) {
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (!lines.length) {
      continue;
    }
    if (lines.length === 1) {
      const media = renderStandaloneMedia(lines[0] ?? "");
      if (media) {
        flushList();
        out.push(media);
        continue;
      }
    }
    if (lines.every((line) => line.startsWith("- "))) {
      list = lines.map((line) => line.slice(2));
      flushList();
      continue;
    }
    flushList();
    const text = lines.join(" ");
    if (text.startsWith("## ")) {
      out.push(`<h2>${inline(text.slice(3))}</h2>`);
    } else if (text.startsWith("### ")) {
      out.push(`<h3>${inline(text.slice(4))}</h3>`);
    } else if (text.startsWith("> ")) {
      out.push(`<blockquote><p>${inline(text.slice(2))}</p></blockquote>`);
    } else {
      out.push(`<p>${inline(text)}</p>`);
    }
  }
  flushList();
  return out.join("\n");
}

export function isIsoDate(value: string): boolean {
  return DATE_RE.test(value);
}

export function rewriteDraftMediaUrls(html: string): string {
  return html.replaceAll("/media/blog/", "/admin/blog/media/");
}

export function collectMediaIds(markdown: string, cover: string): string[] {
  const ids = new Set<string>();
  const blob = `${cover}\n${markdown}`;
  const re = /\/(?:media\/blog|admin\/blog\/media)\/([a-zA-Z0-9_-]+)\//g;
  for (const match of blob.matchAll(re)) {
    if (match[1]) {
      ids.add(match[1]);
    }
  }
  return [...ids];
}

export function publicizeMediaUrls(value: string): string {
  return value.replaceAll("/admin/blog/media/", "/media/blog/");
}
