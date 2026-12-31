import type { Metadata } from "next";
import Link from "next/link";

import styles from "@/components/admin/admin.module.css";
import { getAdminIdentity } from "@/lib/store/admin-auth";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

// getAdminIdentity() reads request headers, which opts every admin page
// into dynamic rendering; force-dynamic makes that explicit for D1 pages.
export const dynamic = "force-dynamic";

const NAV_LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/bundles", label: "Bundles" },
  { href: "/admin/suppliers", label: "Suppliers" },
  { href: "/admin/discounts", label: "Discounts" },
  { href: "/admin/shipping", label: "Shipping" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/blog", label: "Blog" },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const identity = await getAdminIdentity();

  if (!identity) {
    return (
      <div className={`container ${styles.accessWrap}`}>
        <section className={styles.accessPanel} aria-labelledby="admin-access-title">
          <p className={styles.pageKicker}>ADMIN / ACCESS REQUIRED</p>
          <h1 id="admin-access-title" className={styles.accessTitle}>
            Sign in to reach the admin.
          </h1>
          <p className={styles.accessText}>
            This area is protected by Cloudflare Access. If you are the store owner, open this
            page through the Access-protected host and sign in with your Access identity. If
            Access is not configured yet, this panel is the expected result — the admin stays
            closed until it is.
          </p>
          <Link href="/" className="btn">
            Back to the site
          </Link>
        </section>
      </div>
    );
  }

  return (
    <>
      <div className={styles.shellHeader}>
        <div className={`container ${styles.shellHeaderInner}`}>
          <div className={styles.brandBlock}>
            <Link href="/admin" className={styles.brand}>
              Patriotronix
            </Link>
            <span className={styles.brandSub}>Admin</span>
          </div>

          <nav className={styles.nav} aria-label="Admin">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={styles.navLink}>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className={styles.signedIn}>
            <span>
              {identity.email}{" "}
              <span className={`chip ${identity.via === "dev" ? styles.chipDraft : styles.chipOk}`}>
                {identity.via === "dev" ? "Local dev" : "Access"}
              </span>
            </span>
            <Link href="/">View site</Link>
          </div>
        </div>
      </div>
      <div className={`container ${styles.mainWrap}`}>{children}</div>
    </>
  );
}
