import { handleMediaUpload } from "@/lib/blog-http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleMediaUpload(request);
}
