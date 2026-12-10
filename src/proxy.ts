import { NextResponse, type NextRequest } from "next/server";

/**
 * Only these hosts may be indexed. Anything else — the workers.dev preview
 * URL, localhost, a future staging hostname — is answered with
 * `X-Robots-Tag: noindex, nofollow`, so a preview can never be indexed or
 * compete with the real site. Add a host here only when it is a production
 * origin (plan §12: the apex and www belong to this site).
 */
const INDEXABLE_HOSTS = new Set(["patriotronix.com", "www.patriotronix.com"]);

export function proxy(request: NextRequest) {
  const [hostname = ""] = (request.headers.get("host") ?? "").split(":");
  // Strip a trailing dot: `patriotronix.com.` is the same host as the apex.
  const host = hostname.toLowerCase().replace(/\.$/, "");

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
