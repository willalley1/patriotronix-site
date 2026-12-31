import { describe, expect, it } from "vitest";

import { listPosts, parsePost, renderMarkdown } from "./blog";
import { embedSrc, slugFromTitle } from "./blog-markdown";

describe("blog content", () => {
  it("parses frontmatter and body", () => {
    const post = parsePost("x", "---\ntitle: T\ndescription: D\ndate: 2026-12-29\ntags: a, b\n---\nBody.");
    expect(post.title).toBe("T");
    expect(post.tags).toEqual(["a", "b"]);
    expect(post.author).toBe("Will Alley");
    expect(post.cover).toBe("");
  });

  it("seed posts load, newest first, all fields present", () => {
    const posts = listPosts();
    expect(posts.length).toBeGreaterThanOrEqual(3);
    for (const p of posts) {
      expect(p.title.length).toBeGreaterThan(0);
      expect(p.description.length).toBeGreaterThan(0);
      expect(p.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const dates = posts.map((p) => p.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("renders the markdown subset and escapes raw HTML", () => {
    const html = renderMarkdown("## Head\n\nPara with **bold** and [link](/blog) and <script>x</script>.\n\n- one\n- two");
    expect(html).toContain("<h2>Head</h2>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('<a href="/blog">link</a>');
    expect(html).not.toContain("<script>");
    expect(html).toContain("<li>one</li>");
  });

  it("renders images, players and safe embeds", () => {
    const html = renderMarkdown(
      '![Bench](/media/blog/abc123/orig.png "On the bench")\n\n::video /media/blog/vid1/orig.mp4\n\n::audio /media/blog/aud1/orig.mp3\n\n::embed https://www.youtube.com/watch?v=dQw4w9wgGcQ',
    );
    expect(html).toContain('src="/media/blog/abc123/orig.png"');
    expect(html).toContain('alt="Bench"');
    expect(html).toContain("On the bench");
    expect(html).toContain("loading=\"lazy\"");
    expect(html).toContain("<video");
    expect(html).toContain("<audio");
    expect(html).toContain("youtube-nocookie.com/embed/dQw4w9wgGcQ");
    expect(html).toContain("sandbox=");
  });

  it("refuses unsafe embed hosts and javascript URLs", () => {
    expect(embedSrc("https://evil.example/embed")).toBeNull();
    expect(embedSrc("javascript:alert(1)")).toBeNull();
    const html = renderMarkdown("::embed https://evil.example/watch");
    expect(html).not.toContain("<iframe");
    expect(html).toContain("https://evil.example/watch");
  });

  it("builds a slug from a title", () => {
    expect(slugFromTitle("Hello, World!")).toBe("hello-world");
  });
});
