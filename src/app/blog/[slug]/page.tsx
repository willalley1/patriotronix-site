import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { BlogMetricool } from "@/components/BlogMetricool";
import { getPublishedPost, listPosts, renderMarkdown } from "@/lib/blog";
import { blogUrl } from "@/lib/blog-urls";
import { site } from "@/lib/site";

import styles from "../blog.module.css";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export function generateStaticParams() {
  return listPosts().map((post) => ({ slug: post.slug }));
}

function coverImage(cover: string, title: string) {
  if (cover.startsWith("/") || cover.startsWith("https://")) {
    return { url: cover, alt: title };
  }
  return { url: "/og/home.png", width: 1200, height: 630, alt: title };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) return {};
  const url = blogUrl(`/blog/${post.slug}`);
  const image = coverImage(post.cover, post.title);
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url, types: { "application/rss+xml": blogUrl("/rss.xml") } },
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
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: `${post.title} · ${site.name}`,
      description: post.description,
      images: [image.url],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    author: { "@type": "Person", name: post.author },
    image: post.cover || `https://${site.domain}/og/home.png`,
    mainEntityOfPage: blogUrl(`/blog/${post.slug}`),
  };
  return (
    <article className={`container ${styles.article}`}>
      <BlogMetricool key={post.slug} />
      <p className="eyebrow">
        BLOG / {post.date} · {post.author}
        {post.tags.length ? ` · ${post.tags.join(" / ")}` : ""}
      </p>
      <h1 className={styles.title}>{post.title}</h1>
      <p className={styles.lede}>{post.description}</p>
      {post.cover ? (
        // Cover is a stored media URL or site path; the renderer still escapes body HTML.
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.cover} src={post.cover} alt={post.title} />
      ) : null}
      <div
        className={`prose ${styles.body}`}
        dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }}
      />
      <p className={styles.back}>
        <Link href={blogUrl("/")}>← All entries</Link> · <a href={blogUrl("/rss.xml")}>RSS</a>
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </article>
  );
}
