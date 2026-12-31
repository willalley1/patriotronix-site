import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import styles from "@/components/admin/admin.module.css";
import blogStyles from "@/app/blog/blog.module.css";
import { getPost, renderMarkdown } from "@/lib/blog";
import { rewriteDraftMediaUrls } from "@/lib/blog-markdown";
import { getAdminPost } from "@/lib/blog-store";

export const metadata: Metadata = { title: "Preview blog post", robots: { index: false, follow: false } };

export default async function PreviewBlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const stored = await getAdminPost(slug);
  const post = stored ?? getPost(slug);
  if (!post) {
    notFound();
  }
  const html = rewriteDraftMediaUrls(renderMarkdown(post.body));
  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / BLOG / PREVIEW</p>
          <h1 className={styles.pageTitle}>{post.title}</h1>
          <p className={styles.pageLede}>{post.description}</p>
        </div>
        <Link href={`/admin/blog/${post.slug}`} className="btn">
          Back to editor
        </Link>
      </div>
      {post.cover ? (
        // Preview uses the Access-protected media route for draft files.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className={blogStyles.cover}
          src={post.cover.replace("/media/blog/", "/admin/blog/media/")}
          alt={post.title}
        />
      ) : null}
      <div className={`prose ${blogStyles.body}`} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
