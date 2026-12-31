import { handleUpdatePost } from "@/lib/blog-http";

export const dynamic = "force-dynamic";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  return handleUpdatePost(request, slug);
}
