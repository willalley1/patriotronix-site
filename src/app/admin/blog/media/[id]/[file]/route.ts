import { getAdminIdentity } from "@/lib/store/admin-auth";
import { readBlogMediaObject } from "@/lib/blog-media";

export const dynamic = "force-dynamic";

function notFound(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
): Promise<Response> {
  const identity = await getAdminIdentity();
  if (!identity) {
    return notFound();
  }
  const { id, file } = await params;
  const found = await readBlogMediaObject(id, file);
  if (!found) {
    return notFound();
  }
  return new Response(found.body, {
    headers: {
      "Content-Type": found.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
