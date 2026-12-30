import { describe, expect, it } from "vitest";

import { listPosts, parsePost, renderMarkdown } from "./blog";

describe("blog content", () => {
  it("parses frontmatter and body", () => {
    const post = parsePost("x", "---\ntitle: T\ndescription: D\ndate: 2026-12-29\ntags: a, b\n---\nBody.");
    expect(post.title).toBe("T");
    expect(post.tags).toEqual(["a", "b"]);
    expect(post.author).toBe("Will Alley");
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
});
