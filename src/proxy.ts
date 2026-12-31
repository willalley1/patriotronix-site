import { NextResponse, type NextRequest } from "next/server";

/**
 * Only these hosts may be indexed. Anything else — the workers.dev preview
 * URL, localhost, a future staging hostname — is answered with
 * `X-Robots-Tag: noindex, nofollow`, so a preview can never be indexed or
 * compete with the real site. Add a host here only when it is a production
 * origin (plan §12: the apex and www belong to this site, and
 * store.patriotronix.com is the owner-approved store host;
 * blog.patriotronix.com is the owner-requested blog host, 2026-12-31).
 */
const APEX_HOST = "patriotronix.com";
const STORE_HOST = "store.patriotronix.com";
const BLOG_HOST = "blog.patriotronix.com";
const INDEXABLE_HOSTS = new Set([APEX_HOST, "www.patriotronix.com", STORE_HOST, BLOG_HOST]);

/** Paths that live on the apex, not on the store or blog hosts. */
const APEX_ONLY_ROOTS = ["/meridian", "/about", "/contact", "/mission", "/waitlist"] as const;

/** App routes that are not part of the store tree and must not be rewritten onto it. */
const STORE_HOST_APP_ROUTES = new Set([
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico",
  "/icon.svg",
  "/apple-icon.png",
  "/opengraph-image",
  "/twitter-image",
  "/manifest.webmanifest",
]);

const BLOG_HOST_APP_ROUTES = new Set([
  ...STORE_HOST_APP_ROUTES,
  "/rss.xml",
]);

const BLOG_SLUG_RE = /^\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isApexOnlyPath(pathname: string): boolean {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return true;
  }
  if (pathname === "/legal" || pathname.startsWith("/legal/")) {
    return true;
  }
  return APEX_ONLY_ROOTS.some(
    (root) => pathname === root || pathname.startsWith(`${root}/`),
  );
}

function redirectTo(host: string, pathname: string, search: string, request: NextRequest, noindex = false) {
  const response = NextResponse.redirect(new URL(`https://${host}${pathname}${search}`, request.url), 301);
  if (noindex) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

/**
 * The store host serves only the store tree. Admin and the marketing/legal
 * pages live on the apex; the department tree is anything else, so a handle
 * such as `/software` is the Software department rather than the marketing
 * page. Shared links to that page use `mainSiteUrl` (src/lib/site.ts). API routes keep their own paths (checkout, webhooks, search, events).
 */
export function proxy(request: NextRequest) {
  const [hostname = ""] = (request.headers.get("host") ?? "").split(":");
  // Strip a trailing dot: `patriotronix.com.` is the same host as the apex.
  const host = hostname.toLowerCase().replace(/\.$/, "");
  const { pathname, search } = request.nextUrl;

  // Plan §12: www 301s to the apex. This runs before the allowlist, so a www
  // host redirects whether or not it is indexable.
  if (host.startsWith("www.")) {
    const apex = host.slice(4);
    const destination = new URL(
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
      `https://${apex}`,
    );
    return NextResponse.redirect(destination, 301);
  }

  // The store host serves only the store tree. Legal pages live on the apex
  // (and stay noindex); admin stays on the apex only. Everything else in the
  // store tree is rewritten onto the existing /store/** routes.
  if (host === STORE_HOST) {
    if (pathname === "/blog" || pathname.startsWith("/blog/")) {
      const rest = pathname === "/blog" ? "/" : pathname.slice("/blog".length);
      return redirectTo(BLOG_HOST, rest === "/rss.xml" ? "/rss.xml" : rest, search, request);
    }
    if (isApexOnlyPath(pathname)) {
      return redirectTo(APEX_HOST, pathname, search, request, true);
    }
    if (STORE_HOST_APP_ROUTES.has(pathname) || pathname.startsWith("/api/")) {
      // Metadata, static, and API routes keep their own paths on the store host.
      return NextResponse.next();
    }
    const internal =
      pathname === "/"
        ? "/store"
        : pathname === "/store" || pathname.startsWith("/store/")
          ? pathname
          : `/store${pathname}`;
    return NextResponse.rewrite(new URL(`${internal}${search}`, request.url));
  }

  // The blog host serves only the blog tree. Short URLs are canonical:
  // / is the index, /rss.xml is the feed, /<slug> is a post.
  if (host === BLOG_HOST) {
    if (isApexOnlyPath(pathname) || pathname === "/store" || pathname.startsWith("/store/")) {
      return redirectTo(APEX_HOST, pathname, search, request, true);
    }
    if (pathname === "/blog" || pathname.startsWith("/blog/")) {
      const rest = pathname === "/blog" ? "/" : pathname.slice("/blog".length);
      return redirectTo(BLOG_HOST, rest, search, request);
    }
    if (pathname === "/blog/rss.xml") {
      return redirectTo(BLOG_HOST, "/rss.xml", search, request);
    }
    if (
      BLOG_HOST_APP_ROUTES.has(pathname) ||
      pathname.startsWith("/api/") ||
      pathname.startsWith("/media/")
    ) {
      if (pathname === "/rss.xml") {
        return NextResponse.rewrite(new URL(`/blog/rss.xml${search}`, request.url));
      }
      return NextResponse.next();
    }
    if (pathname === "/") {
      return NextResponse.rewrite(new URL(`/blog${search}`, request.url));
    }
    if (BLOG_SLUG_RE.test(pathname)) {
      return NextResponse.rewrite(new URL(`/blog${pathname}${search}`, request.url));
    }
    return NextResponse.next();
  }

  // patriotronix.com/store/** 301s to the store host, keeping the path
  // without the /store prefix so /store/cart becomes /cart there.
  if (host === APEX_HOST && (pathname === "/store" || pathname.startsWith("/store/"))) {
    const rest = pathname === "/store" ? "" : pathname.slice("/store".length);
    return NextResponse.redirect(
      new URL(`https://${STORE_HOST}${rest}${search}`, request.url),
      301,
    );
  }

  // patriotronix.com/blog/** 301s to the blog host, without the /blog prefix.
  if (host === APEX_HOST && (pathname === "/blog" || pathname.startsWith("/blog/"))) {
    const rest = pathname === "/blog" ? "/" : pathname.slice("/blog".length);
    return NextResponse.redirect(new URL(`https://${BLOG_HOST}${rest}${search}`, request.url), 301);
  }

  if (INDEXABLE_HOSTS.has(host)) {
    return NextResponse.next();
  }

  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  // Only Next internals and the favicon skip the host check. Excluding paths by
  // file extension would let a page route containing a dot escape the header.
  // Static files are served by the ASSETS binding before the Worker anyway.
  matcher: ["/((?!_next/|favicon\\.ico).*)"],
};
