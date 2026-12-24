import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { saveSettings } from "@/app/admin/actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { accessConfigured } from "@/lib/store/admin-auth";
import { getDb } from "@/lib/store/db";
import { emailConfigured } from "@/lib/store/email";
import { getEnv } from "@/lib/store/env";
import { readSettings } from "@/lib/store/settings";
import { shippingRatesForWeight } from "@/lib/store/shipping";
import { stripeConfigured, webhookConfigured } from "@/lib/store/stripe";

export const metadata: Metadata = { title: "Settings" };

type ConfigRow = { label: string; done: boolean; detail: string };

export default async function AdminSettingsPage() {
  await connection();
  const db = await getDb();
  const env = await getEnv();
  const settings = await readSettings(db);
  const [ratesForOneKg, accessIsConfigured] = await Promise.all([
    shippingRatesForWeight(db, 1000),
    accessConfigured(),
  ]);

  const configRows: ConfigRow[] = [
    {
      label: "Stripe secret key",
      done: stripeConfigured(env),
      detail: "Server secret (STRIPE_SECRET_KEY). Never entered in this form.",
    },
    {
      label: "Stripe webhook",
      done: webhookConfigured(env),
      detail: "Server secret (STRIPE_WEBHOOK_SECRET) for verifying paid/refund events.",
    },
    {
      label: "Cloudflare Access",
      done: accessIsConfigured,
      detail: "Access team domain and audience from the environment.",
    },
    {
      label: "Resend email",
      done: emailConfigured(env, settings.from_email),
      detail: "RESEND_API_KEY plus the from email saved below.",
    },
    {
      label: "Shipping rate for 1 kg",
      done: ratesForOneKg.length > 0,
      detail: "Managed under Shipping.",
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / SETTINGS</p>
          <h1 className={styles.pageTitle}>Store settings</h1>
          <p className={styles.pageLede}>
            The switches and addresses stored with the shop. Secret keys (Stripe, Resend, Access)
            live in the environment, never in this form.
          </p>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="settings-form-title">
        <h2 id="settings-form-title" className={styles.sectionTitle}>
          Settings
        </h2>
        <AdminForm action={saveSettings} className={styles.stackForm}>
          <label className={styles.checkRow} htmlFor="settings-checkout">
            <input
              id="settings-checkout"
              type="checkbox"
              name="checkout_enabled"
              defaultChecked={settings.checkout_enabled}
            />
            <span>
              <strong>Checkout enabled.</strong> Buyers can pay when this is on. Keep it off until
              Stripe, the webhook, email and shipping rates all pass the checklist below.
            </span>
          </label>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="settings-owner-email">
                Owner email
              </label>
              <input
                id="settings-owner-email"
                name="owner_email"
                type="email"
                className={styles.input}
                defaultValue={settings.owner_email}
                maxLength={254}
                placeholder="ops@example.com"
              />
              <p className={styles.helpText}>Where store notifications are addressed.</p>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="settings-from-email">
                From email
              </label>
              <input
                id="settings-from-email"
                name="from_email"
                type="email"
                className={styles.input}
                defaultValue={settings.from_email}
                maxLength={254}
                placeholder="orders@patriotronix.com"
              />
              <p className={styles.helpText}>
                Sender for Resend email, including supplier purchase orders. Must be allowed by
                the verified sending domain.
              </p>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="settings-tax-code">
                Tax code
              </label>
              <input
                id="settings-tax-code"
                name="tax_code"
                className={`${styles.input} ${styles.inputMono}`}
                defaultValue={settings.tax_code}
                maxLength={40}
                placeholder="e.g. your recorded tax treatment"
              />
              <p className={styles.helpText}>
                Recorded tax treatment for the store. Leave blank until it is decided — the
                overview checklist flags it as outstanding.
              </p>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="settings-store-notice">
              Store notice
            </label>
            <textarea
              id="settings-store-notice"
              name="store_notice"
              className={styles.input}
              defaultValue={settings.store_notice}
              maxLength={500}
              rows={3}
              placeholder="Optional short notice shown with the store, e.g. current dispatch note."
            />
          </div>

          <div className={styles.formActions}>
            <button type="submit" className="btn btnPrimary">
              Save settings
            </button>
          </div>
        </AdminForm>
      </section>

      <section className={styles.sectionPanel} aria-labelledby="config-title">
        <h2 id="config-title" className={styles.sectionTitle}>
          Environment configuration
        </h2>
        <p className={styles.sectionText}>
          Read-only. These values come from the deployment environment (.dev.vars locally,
          wrangler secrets when deployed) so no secret is ever typed into, or shown by, the admin.
        </p>
        <ul className={styles.checklist}>
          {configRows.map((row) => (
            <li key={row.label} className={styles.checklistItem}>
              <span>
                <span className={styles.checkLabel}>{row.label}</span>
                <br />
                <span className={styles.checkDetail}>{row.detail}</span>
              </span>
              <span className={`chip ${row.done ? styles.chipOk : styles.chipBad}`}>
                {row.done ? "Configured" : "Missing"}
              </span>
            </li>
          ))}
        </ul>
        <p className={styles.smallMuted}>
          Related: <Link href="/admin/shipping">Shipping rates</Link> ·{" "}
          <Link href="/admin">Overview checklist</Link>
        </p>
      </section>
    </div>
  );
}
