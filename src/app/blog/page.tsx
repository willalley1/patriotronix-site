import Link from "next/link";
import { connection } from "next/server";

import { BlogMetricool } from "@/components/BlogMetricool";
import { Section } from "@/components/Section";
import { listPublishedPosts } from "@/lib/blog";
import { blogUrl } from "@/lib/blog-urls";
import { pageMetadata } from "@/lib/metadata";

import styles from "./blog.module.css";

const blogMeta = pageMetadata("blog");
export const metadata = {
  ...blogMeta,
  alternates: { canonical: blogUrl("/"), types: { "application/rss+xml": blogUrl("/rss.xml") } },
  openGraph: blogMeta.openGraph
    ? { ...blogMeta.openGraph, url: blogUrl("/") }
    : undefined,
};
export const dynamic = "force-dynamic";

export default async function BlogIndex() {
  await connection();
  const posts = await listPublishedPosts();
  return (
    <Section
      index="01"
      name="BLOG / BUILD LOG"
      title="Built in public. Inspected in public."
      lede="Build logs, bench notes and engineering lessons from Patriotronix — written as the work happens, receipts included."
    >
      <BlogMetricool />
      {posts.length === 0 ? (
        <p className={styles.cardText}>No published entries yet.</p>
      ) : (
        <ul className={styles.list}>
          {posts.map((post) => (
            <li key={post.slug} className={styles.card}>
              <p className="eyebrow">
                {post.date} · {post.author}
                {post.tags.length ? ` · ${post.tags.join(" / ")}` : ""}
              </p>
              <h3 className={styles.cardTitle}>
                <Link href={blogUrl(`/blog/${post.slug}`)}>{post.title}</Link>
              </h3>
              <p className={styles.cardText}>{post.description}</p>
              <Link href={blogUrl(`/blog/${post.slug}`)} className={styles.readMore}>
                Read entry →
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.rss}>
        Subscribe: <a href={blogUrl("/rss.xml")}>RSS feed</a>
      </p>
    </Section>
  );
}
