import type { Metadata } from "next";
import { connection } from "next/server";

import { saveDiscount } from "@/app/admin/actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { formatDateOnly } from "@/components/admin/format";
import { allRows, getDb } from "@/lib/store/db";
import { centsToInput, formatCents } from "@/lib/store/money";
import type { DiscountRow } from "@/lib/store/types";

export const metadata: Metadata = { title: "Discounts" };

function discountValueLabel(discount: DiscountRow): string {
  return discount.kind === "percent"
    ? `${discount.value}% off`
    : `${formatCents(discount.value)} off`;
}

function expiryInputValue(expiresAt: number | null): string {
  return expiresAt === null ? "" : new Date(expiresAt).toISOString().slice(0, 10);
}

function DiscountFields({ discount }: { discount?: DiscountRow }) {
  const key = discount?.code ?? "new";
  return (
    <>
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`discount-code-${key}`}>
            Code *
          </label>
          <input
            id={`discount-code-${key}`}
            name="code"
            className={`${styles.input} ${styles.inputMono}`}
            defaultValue={discount?.code ?? ""}
            maxLength={32}
            required
            readOnly={Boolean(discount)}
            placeholder="LAUNCH10"
          />
          <p className={styles.helpText}>
            2–32 letters, digits, dash or underscore.{" "}
            {discount ? "The code itself cannot be renamed — create a new code instead." : ""}
          </p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`discount-kind-${key}`}>
            Kind *
          </label>
          <select
            id={`discount-kind-${key}`}
            name="kind"
            className={styles.input}
            defaultValue={discount?.kind ?? "percent"}
            required
          >
            <option value="percent">Percent off</option>
            <option value="fixed">Fixed amount off</option>
          </select>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`discount-value-${key}`}>
            Value *
          </label>
          <input
            id={`discount-value-${key}`}
            name="value"
            className={styles.input}
            inputMode="decimal"
            required
            defaultValue={
              discount
                ? discount.kind === "percent"
                  ? String(discount.value)
                  : centsToInput(discount.value)
                : ""
            }
            placeholder="10 for percent, 5.00 for fixed"
          />
          <p className={styles.helpText}>
            Percent: whole number, e.g. 10 means 10% off. Fixed: dollars, e.g. 5.00.
          </p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`discount-min-${key}`}>
            Minimum subtotal (dollars)
          </label>
          <input
            id={`discount-min-${key}`}
            name="min_subtotal_dollars"
            className={styles.input}
            inputMode="decimal"
            defaultValue={discount ? centsToInput(discount.min_subtotal_cents) : "0.00"}
            placeholder="0.00"
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`discount-expires-${key}`}>
            Expires on
          </label>
          <input
            id={`discount-expires-${key}`}
            name="expires_at"
            type="date"
            className={styles.input}
            defaultValue={discount ? expiryInputValue(discount.expires_at) : ""}
          />
          <p className={styles.helpText}>Leave blank for no expiry.</p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`discount-max-${key}`}>
            Max uses
          </label>
          <input
            id={`discount-max-${key}`}
            name="max_uses"
            type="number"
            min={1}
            step={1}
            className={styles.input}
            defaultValue={discount?.max_uses ?? ""}
            placeholder="No limit"
          />
        </div>
      </div>
      <label className={styles.checkRow} htmlFor={`discount-active-${key}`}>
        <input
          id={`discount-active-${key}`}
          type="checkbox"
          name="active"
          defaultChecked={discount ? discount.active === 1 : true}
        />
        <span>Active — buyers can apply this code</span>
      </label>
    </>
  );
}

export default async function AdminDiscountsPage() {
  await connection();
  const db = await getDb();
  const discounts = await allRows<DiscountRow>(
    db.prepare("SELECT * FROM discounts ORDER BY created_at DESC, code ASC"),
  );

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / DISCOUNTS</p>
          <h1 className={styles.pageTitle}>Discounts</h1>
          <p className={styles.pageLede}>
            Percent or fixed codes buyers can apply in the cart. Saving a code that already exists
            updates it and keeps its use count.
          </p>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="new-discount-title">
        <h2 id="new-discount-title" className={styles.sectionTitle}>
          Create a discount
        </h2>
        <AdminForm action={saveDiscount} className={styles.stackForm}>
          <DiscountFields />
          <div className={styles.formActions}>
            <button type="submit" className="btn btnPrimary">
              Create discount
            </button>
          </div>
        </AdminForm>
      </section>

      {discounts.length > 0 ? (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Value</th>
                  <th scope="col">Min subtotal</th>
                  <th scope="col">Expires</th>
                  <th scope="col">Used</th>
                  <th scope="col">Active</th>
                </tr>
              </thead>
              <tbody>
                {discounts.map((discount) => (
                  <tr key={discount.code}>
                    <td className={styles.mono}>{discount.code}</td>
                    <td>{discountValueLabel(discount)}</td>
                    <td>{formatCents(discount.min_subtotal_cents)}</td>
                    <td className={styles.muted}>
                      {discount.expires_at === null ? "Never" : formatDateOnly(discount.expires_at)}
                    </td>
                    <td>
                      {discount.used}
                      {discount.max_uses !== null ? ` / ${discount.max_uses}` : ""}
                    </td>
                    <td>
                      <span className={`chip ${discount.active === 1 ? styles.chipActive : styles.chipArchived}`}>
                        {discount.active === 1 ? "active" : "off"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.stackForm}>
            {discounts.map((discount) => (
              <details key={discount.code} className={styles.detailsBox}>
                <summary>Edit {discount.code}</summary>
                <AdminForm action={saveDiscount} className={styles.detailsForm}>
                  <DiscountFields discount={discount} />
                  <div className={styles.formActions}>
                    <button type="submit" className="btn">
                      Save discount
                    </button>
                  </div>
                </AdminForm>
              </details>
            ))}
          </div>
        </>
      ) : (
        <div className={styles.emptyState}>
          <p>No discount codes yet. Create one only when there is a real code to share.</p>
        </div>
      )}
    </div>
  );
}
