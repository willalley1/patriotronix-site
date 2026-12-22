import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import styles from "@/components/admin/admin.module.css";
import { formatDateTime } from "@/components/admin/format";
import { accessConfigured } from "@/lib/store/admin-auth";
import { countProductsByStatus } from "@/lib/store/catalog";
import { allRows, firstRow, getDb } from "@/lib/store/db";
import { emailConfigured } from "@/lib/store/email";
import { getEnv } from "@/lib/store/env";
import { readSettings } from "@/lib/store/settings";
import { shippingRatesForWeight } from "@/lib/store/shipping";
import { stripeConfigured, webhookConfigured } from "@/lib/store/stripe";

export const metadata: Metadata = { title: "Overview" };

type LowStockRow = {
  variant_id: string;
  sku: string;
  variant_title: string;
  stock: number;
  product_id: string;
  product_title: string;
};

type ChecklistItem = {
  label: string;
  done: boolean;
  detail: string;
  href?: string;
  hrefLabel?: string;
};

export default async function AdminOverviewPage() {
  await connection();
  const db = await getDb();
  const env = await getEnv();
  const settings = await readSettings(db);

  const [counts, openOrdersRow, lowStock, ratesForOneKg, accessIsConfigured] = await Promise.all([
    countProductsByStatus(db),
    firstRow<{ c: number }>(
      db.prepare("SELECT COUNT(*) AS c FROM orders WHERE status IN ('pending', 'paid')"),
    ),
    allRows<LowStockRow>(
      db.prepare(
        `SELECT v.id AS variant_id, v.sku, v.title AS variant_title, v.stock,
                p.id AS product_id, p.title AS product_title
         FROM variants v
         JOIN products p ON p.id = v.product_id
         WHERE v.stock <= 3 AND v.active = 1
         ORDER BY v.stock ASC, p.title ASC, v.title ASC
         LIMIT 20`,
      ),
    ),
    shippingRatesForWeight(db, 1000),
    accessConfigured(),
  ]);

  const openOrders = openOrdersRow?.c ?? 0;
  const stripeOk = stripeConfigured(env);
  const webhookOk = webhookConfigured(env);
  const emailOk = emailConfigured(env, settings.from_email);
  const shippingOk = ratesForOneKg.length > 0;

  const checklist: ChecklistItem[] = [
    {
      label: "Stripe secret key",
      done: stripeOk,
      detail: stripeOk
        ? "Configured. Checkout sessions can be created."
        : "Set STRIPE_SECRET_KEY (.dev.vars locally, wrangler secret when deployed).",
    },
    {
      label: "Stripe webhook",
      done: webhookOk,
      detail: webhookOk
        ? "Configured. Paid orders will be recorded by the webhook."
        : "Set STRIPE_WEBHOOK_SECRET and point the Stripe webhook at this site's webhook route.",
    },
    {
      label: "Cloudflare Access",
      done: accessIsConfigured,
      detail: accessIsConfigured
        ? "Configured. This admin verifies the Access JWT on every request."
        : "Not configured yet — the admin is closed to everyone except local dev. Set ACCESS_TEAM_DOMAIN and ACCESS_AUD.",
    },
    {
      label: "Resend email",
      done: emailOk,
      detail: emailOk
        ? "Configured with a from address. Order and supplier email can send."
        : settings.from_email.trim()
          ? "Set RESEND_API_KEY. From address is recorded in Settings."
          : "Set RESEND_API_KEY and a from email under Settings.",
      href: "/admin/settings",
      hrefLabel: "Settings",
    },
    {
      label: "Shipping rates",
      done: shippingOk,
      detail: shippingOk
        ? "At least one active rate covers a 1 kg parcel."
        : "No active rate covers 1 kg. Add rates under Shipping before enabling checkout.",
      href: "/admin/shipping",
      hrefLabel: "Shipping",
    },
    {
      label: "Tax code",
      done: settings.tax_code.trim() !== "",
      detail:
        settings.tax_code.trim() !== ""
          ? `Recorded: ${settings.tax_code.trim()}.`
          : "No tax code recorded. Add the tax treatment for this store under Settings.",
      href: "/admin/settings",
      hrefLabel: "Settings",
    },
    {
      label: "Products listed",
      done: counts.all > 0,
      detail:
        counts.all > 0
          ? `${counts.all} product(s) in the catalogue.`
          : "The catalogue is empty. Add the first product to open the shelf.",
      href: "/admin/products/new",
      hrefLabel: "New product",
    },
    {
      label: "Checkout",
      done: settings.checkout_enabled,
      detail: settings.checkout_enabled
        ? "Enabled in Settings. Buyers can pay."
        : "Off. Buyers can browse, but checkout stays closed until you enable it in Settings.",
      href: "/admin/settings",
      hrefLabel: "Settings",
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / OVERVIEW</p>
          <h1 className={styles.pageTitle}>Store overview</h1>
          <p className={styles.pageLede}>
            Catalogue, orders ready to fulfil, stock running low, and the setup pieces that still
            have to be in place before the shelf opens.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/products/new" className="btn btnPrimary">
            New product
          </Link>
          <Link href="/admin/inventory" className="btn">
            Adjust stock
          </Link>
        </div>
      </div>

      <div className={styles.gridStats}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Products</span>
          <span className={styles.statValue}>{counts.all}</span>
          <span className={styles.statHint}>
            {counts.active} active · {counts.draft} draft · {counts.archived} archived.{" "}
            <Link href="/admin/products">Manage</Link>
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Open orders</span>
          <span className={styles.statValue}>{openOrders}</span>
          <span className={styles.statHint}>
            Pending or paid and not yet fulfilled. <Link href="/admin/orders">View orders</Link>
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Low stock (≤ 3)</span>
          <span className={styles.statValue}>{lowStock.length}</span>
          <span className={styles.statHint}>
            Active variants at three or fewer. <Link href="/admin/inventory">Inventory</Link>
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Checkout</span>
          <span className={styles.statValue}>{settings.checkout_enabled ? "On" : "Off"}</span>
          <span className={styles.statHint}>
            Controlled in <Link href="/admin/settings">Settings</Link>. Stripe, webhook, email and
            shipping readiness is in the checklist below.
          </span>
        </div>
      </div>

      <div className={styles.splitGrid}>
        <section className={styles.sectionPanel} aria-labelledby="low-stock-title">
          <h2 id="low-stock-title" className={styles.sectionTitle}>
            Low stock
          </h2>
          {lowStock.length > 0 ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Variant</th>
                    <th scope="col">SKU</th>
                    <th scope="col">Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((row) => (
                    <tr key={row.variant_id}>
                      <td>
                        <Link href={`/admin/products/${row.product_id}`}>{row.product_title}</Link>
                      </td>
                      <td>{row.variant_title}</td>
                      <td className={styles.mono}>{row.sku}</td>
                      <td>
                        <span className={`chip ${styles.chipLow}`}>{row.stock} left</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.sectionText}>
              No active variant is at three or fewer. When one drops that low it appears here
              until stock is adjusted.
            </p>
          )}
          <p className={styles.smallMuted}>
            Checked at {formatDateTime(Date.now())}. Counts come straight from the variants table.
          </p>
        </section>

        <section className={styles.sectionPanel} aria-labelledby="setup-title">
          <h2 id="setup-title" className={styles.sectionTitle}>
            Setup checklist
          </h2>
          <ul className={styles.checklist}>
            {checklist.map((item) => (
              <li key={item.label} className={styles.checklistItem}>
                <span>
                  <span className={styles.checkLabel}>{item.label}</span>
                  <br />
                  <span className={styles.checkDetail}>{item.detail}</span>
                </span>
                <span>
                  <span className={`chip ${item.done ? styles.chipOk : styles.chipBad}`}>
                    {item.done ? "Done" : "Todo"}
                  </span>{" "}
                  {item.href ? <Link href={item.href}>{item.hrefLabel ?? "Open"}</Link> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
