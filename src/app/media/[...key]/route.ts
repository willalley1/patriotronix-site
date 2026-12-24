import { getEnv } from "@/lib/store/env";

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
