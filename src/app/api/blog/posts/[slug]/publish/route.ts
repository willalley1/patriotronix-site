import { handlePublishPost } from "@/lib/blog-http";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  return handlePublishPost(request, slug);
}
