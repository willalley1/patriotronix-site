import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPost, listPosts, renderMarkdown } from "@/lib/blog";
import { site } from "@/lib/site";

import styles from "../blog.module.css";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return listPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  const url = `https://${site.domain}/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    robots: { index: true, follow: true },
    openGraph: {
      type: "article",
      siteName: site.name,
      title: `${post.title} · ${site.name}`,
      description: post.description,
      url,
      publishedTime: post.date,
      authors: [post.author],
      tags: post.tags,
      images: [{ url: "/og/home.png", width: 1200, height: 630, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${post.title} · ${site.name}`,
      description: post.description,
      images: ["/og/home.png"],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    author: { "@type": "Person", name: post.author },
    mainEntityOfPage: `https://${site.domain}/blog/${post.slug}`,
  };
  return (
    <article className={`container ${styles.article}`}>
      <p className="eyebrow">
        BLOG / {post.date} · {post.author}
        {post.tags.length ? ` · ${post.tags.join(" / ")}` : ""}
      </p>
      <h1 className={styles.title}>{post.title}</h1>
      <p className={styles.lede}>{post.description}</p>
      <div
        className={`prose ${styles.body}`}
        dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }}
      />
      <p className={styles.back}>
        <Link href="/blog">← All entries</Link> · <a href="/blog/rss.xml">RSS</a>
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </article>
  );
}
