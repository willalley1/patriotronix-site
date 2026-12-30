import Link from "next/link";

import { Section } from "@/components/Section";
import { listPosts } from "@/lib/blog";
import { pageMetadata } from "@/lib/metadata";

import styles from "./blog.module.css";

export const metadata = pageMetadata("blog");
export const dynamic = "force-static";

export default function BlogIndex() {
  const posts = listPosts();
  return (
    <Section
      index="01"
      name="BLOG / BUILD LOG"
      title="Built in public. Inspected in public."
      lede="Build logs, bench notes and engineering lessons from Patriotronix — written as the work happens, receipts included."
    >
      <ul className={styles.list}>
        {posts.map((post) => (
          <li key={post.slug} className={styles.card}>
            <p className="eyebrow">
              {post.date} · {post.author}
              {post.tags.length ? ` · ${post.tags.join(" / ")}` : ""}
            </p>
            <h3 className={styles.cardTitle}>
              <Link href={`/blog/${post.slug}`}>{post.title}</Link>
            </h3>
            <p className={styles.cardText}>{post.description}</p>
            <Link href={`/blog/${post.slug}`} className={styles.readMore}>
              Read entry →
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.rss}>
        Subscribe: <a href="/blog/rss.xml">RSS feed</a>
      </p>
    </Section>
  );
}
