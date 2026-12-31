import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import styles from "@/components/admin/admin.module.css";
import { listPosts } from "@/lib/blog";
import { listAdminPosts, listAudit } from "@/lib/blog-store";

export const metadata: Metadata = { title: "Blog" };

export default async function AdminBlogPage() {
  await connection();
  const [stored, audit] = await Promise.all([listAdminPosts(), listAudit(20)]);
  const storedSlugs = new Set(stored.map((post) => post.slug));
  const seeds = listPosts().filter((post) => !storedSlugs.has(post.slug));

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / BLOG</p>
          <h1 className={styles.pageTitle}>Blog</h1>
          <p className={styles.pageLede}>
            Drafts stay private. Publishing puts the entry on /blog, RSS and the sitemap. Muse can
            create drafts through the API; publishing stays with this admin unless you turn Muse
            publish on.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/blog/new" className="btn btnPrimary">
            New post
          </Link>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Date</th>
              <th>Updated by</th>
            </tr>
          </thead>
          <tbody>
            {stored.map((post) => (
              <tr key={post.slug}>
                <td>
                  <Link href={`/admin/blog/${post.slug}`}>{post.title}</Link>
                </td>
                <td>
                  <span className={`chip ${post.status === "published" ? styles.chipOk : styles.chipDraft}`}>
                    {post.status}
                  </span>
                </td>
                <td>{post.date}</td>
                <td>{post.updated_by}</td>
              </tr>
            ))}
            {seeds.map((post) => (
              <tr key={post.slug}>
                <td>
                  <Link href={`/admin/blog/${post.slug}`}>{post.title}</Link>
                </td>
                <td>
                  <span className={`chip ${styles.chipOk}`}>seed</span>
                </td>
                <td>{post.date}</td>
                <td>content/blog</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="blog-audit-title">
        <h2 id="blog-audit-title" className={styles.sectionTitle}>
          Recent audit
        </h2>
        {audit.length === 0 ? (
          <p className={styles.sectionText}>No publish or upload events yet.</p>
        ) : (
          <ul>
            {audit.map((row) => (
              <li key={row.id}>
                {new Date(row.at).toISOString()} · {row.actor} · {row.action} · {row.target}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
