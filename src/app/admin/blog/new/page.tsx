import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import BlogEditorForm from "@/components/admin/BlogEditorForm";
import styles from "@/components/admin/admin.module.css";

export const metadata: Metadata = { title: "New blog post" };

export default async function NewBlogPostPage() {
  await connection();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / BLOG / NEW</p>
          <h1 className={styles.pageTitle}>New post</h1>
          <p className={styles.pageLede}>Write in Markdown, drop media, preview, then save or publish.</p>
        </div>
        <Link href="/admin/blog" className="btn">
          Back to blog
        </Link>
      </div>
      <BlogEditorForm
        initial={{
          title: "",
          slug: "",
          description: "",
          date: today,
          author: "Will Alley",
          tags: "",
          cover: "",
          body: "",
          status: "draft",
        }}
      />
    </div>
  );
}
