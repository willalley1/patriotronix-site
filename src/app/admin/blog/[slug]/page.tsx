import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import BlogEditorForm from "@/components/admin/BlogEditorForm";
import styles from "@/components/admin/admin.module.css";
import { getPost } from "@/lib/blog";
import { getAdminPost } from "@/lib/blog-store";

export const metadata: Metadata = { title: "Edit blog post" };

export default async function EditBlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const stored = await getAdminPost(slug);
  const seed = stored ? null : getPost(slug);
  const post = stored ?? seed;
  if (!post) {
    notFound();
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / BLOG / EDIT</p>
          <h1 className={styles.pageTitle}>{post.title}</h1>
          <p className={styles.pageLede}>
            {stored ? `Status: ${stored.status}.` : "Seed file from content/blog. Saving copies it into D1 as a draft until you publish."}
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href={`/admin/blog/${post.slug}/preview`} className="btn">
            Preview
          </Link>
          <Link href="/admin/blog" className="btn">
            Back to blog
          </Link>
        </div>
      </div>
      <BlogEditorForm
        initial={{
          title: post.title,
          slug: post.slug,
          description: post.description,
          date: post.date,
          author: post.author,
          tags: post.tags.join(", "),
          cover: post.cover,
          body: post.body,
          status: stored?.status ?? "published",
        }}
      />
    </div>
  );
}
