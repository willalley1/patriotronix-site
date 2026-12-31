export const BLOG_HOST = "blog.patriotronix.com";
export const BLOG_ORIGIN = `https://${BLOG_HOST}`;

/**
 * Canonical public URL for a blog path. src/proxy.ts serves the /blog tree at
 * the root of the blog host and 301s patriotronix.com/blog/** there.
 */
export function blogUrl(path = "/"): string {
  if (path === "/blog" || path === "/blog/" || path === "/") {
    return `${BLOG_ORIGIN}/`;
  }
  if (path === "/blog/rss.xml" || path === "/rss.xml") {
    return `${BLOG_ORIGIN}/rss.xml`;
  }
  if (path.startsWith("/blog/")) {
    return `${BLOG_ORIGIN}${path.slice("/blog".length)}`;
  }
  return `${BLOG_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}
