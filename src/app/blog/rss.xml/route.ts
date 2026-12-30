import { listPublishedPosts } from "@/lib/blog";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

function xml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET() {
  const items = (await listPublishedPosts())
    .map(
      (p) => `    <item>
      <title>${xml(p.title)}</title>
      <link>https://${site.domain}/blog/${p.slug}</link>
      <guid>https://${site.domain}/blog/${p.slug}</guid>
      <pubDate>${new Date(`${p.date}T12:00:00Z`).toUTCString()}</pubDate>
      <description>${xml(p.description)}</description>
    </item>`,
    )
    .join("\n");
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Patriotronix Blog</title>
    <link>https://${site.domain}/blog</link>
    <description>Build logs, bench notes and engineering lessons from Patriotronix.</description>
${items}
  </channel>
</rss>
`;
  return new Response(feed, {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  });
}
