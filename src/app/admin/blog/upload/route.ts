import { handleMediaUpload } from "@/lib/blog-http";

export const dynamic = "force-dynamic";

/** Access-protected upload used by the admin editor. Muse uses /api/blog/media. */
export async function POST(request: Request) {
  return handleMediaUpload(request);
}
