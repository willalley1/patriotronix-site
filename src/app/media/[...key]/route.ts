import { getAdminIdentity } from "@/lib/store/admin-auth";
import { getEnv } from "@/lib/store/env";
import { readBlogMediaObject } from "@/lib/blog-media";

function notFound(): Response {
  return new Response("Not found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

async function blogMediaResponse(segments: string[], allowDraft: boolean): Promise<Response> {
  const id = segments[1];
  const file = segments[2];
  if (!id || !file || segments.length !== 3) {
    return notFound();
  }
  const found = await readBlogMediaObject(id, file);
  if (!found) {
    return notFound();
  }
  if (found.record.visibility !== "public") {
    if (!allowDraft) {
      return notFound();
    }
    const identity = await getAdminIdentity();
    if (!identity) {
      return notFound();
    }
  }
  const headers = new Headers();
  headers.set("Content-Type", found.mime);
  headers.set(
    "Cache-Control",
    found.record.visibility === "public" ? "public, max-age=31536000, immutable" : "private, no-store",
  );
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(found.body, { headers });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
): Promise<Response> {
  const { key: rawSegments } = await params;
  const segments = rawSegments.map(decodeSegment);

  if (
    segments.length === 0 ||
    segments.some(
      (segment) => segment.length === 0 || segment === "." || segment === ".." || segment.includes("\\"),
    )
  ) {
    return notFound();
  }

  if (segments[0] === "blog") {
    return blogMediaResponse(segments, false);
  }

  const key = segments.join("/");

  if (!key.startsWith("products/") && !key.startsWith("datasheets/")) {
    return notFound();
  }

  const env = await getEnv();
  const object = await env.MEDIA.get(key);

  if (!object) {
    return notFound();
  }

  const headers = new Headers();
  const contentType = object.httpMetadata?.contentType;
  headers.set(
    "Content-Type",
    contentType && contentType.trim() ? contentType : "application/octet-stream",
  );
  // Keys are unique and immutable once written, so this can be cached hard.
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  if (object.httpEtag) {
    headers.set("ETag", object.httpEtag);
  }

  return new Response(object.body, { headers });
}
