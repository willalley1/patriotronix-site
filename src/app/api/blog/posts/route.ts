import { handleCreatePost, handleListPosts } from "@/lib/blog-http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleListPosts(request);
}

export async function POST(request: Request) {
  return handleCreatePost(request);
}
