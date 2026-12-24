import type { Metadata } from "next";
import { connection } from "next/server";

import { saveShippingRate } from "@/app/admin/actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { allRows, getDb } from "@/lib/store/db";
import { centsToInput, formatCents } from "@/lib/store/money";
import type { ShippingRateRow } from "@/lib/store/types";

export const metadata: Metadata = { title: "Shipping" };

function RateFields({ rate }: { rate?: ShippingRateRow }) {
  const key = rate?.id ?? "new";
  return (
    <>
      {rate ? <input type="hidden" name="id" value={rate.id} /> : null}
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`rate-label-${key}`}>
            Label *
          </label>
          <input
            id={`rate-label-${key}`}
            name="label"
            className={styles.input}
            defaultValue={rate?.label ?? ""}
            maxLength={80}
            required
            placeholder="e.g. Standard parcel"
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`rate-price-${key}`}>
            Rate (dollars) *
          </label>
          <input
            id={`rate-price-${key}`}
            name="rate"
            className={styles.input}
            inputMode="decimal"
            defaultValue={rate ? centsToInput(rate.rate_cents) : ""}
            required
            placeholder="6.50"
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`rate-min-${key}`}>
            Minimum weight (g) *
          </label>
          <input
            id={`rate-min-${key}`}
            name="min_weight_g"
            type="number"
            min={0}
            step={1}
            className={styles.input}
            defaultValue={rate?.min_weight_g ?? 0}
            required
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`rate-max-${key}`}>
            Maximum weight (g) *
          </label>
          <input
            id={`rate-max-${key}`}
            name="max_weight_g"
            type="number"
            min={1}
            step={1}
            className={styles.input}
            defaultValue={rate?.max_weight_g ?? 1000000}
            required
          />
          <p className={styles.helpText}>
            Checkout offers active rates whose weight range covers the cart weight.
          </p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`rate-sort-${key}`}>
            Sort order
          </label>
          <input
            id={`rate-sort-${key}`}
            name="sort"
            type="number"
            min={0}
            step={1}
            className={styles.input}
            defaultValue={rate?.sort ?? 0}
          />
          <p className={styles.helpText}>Lower shows first when several rates cover a weight.</p>
        </div>
      </div>
      <label className={styles.checkRow} htmlFor={`rate-active-${key}`}>
        <input
          id={`rate-active-${key}`}
          type="checkbox"
          name="active"
          defaultChecked={rate ? rate.active === 1 : true}
        />
        <span>Active — offered at checkout</span>
      </label>
    </>
  );
}

export default async function AdminShippingPage() {
  await connection();
  const db = await getDb();
  const rates = await allRows<ShippingRateRow>(
    db.prepare("SELECT * FROM shipping_rates ORDER BY sort ASC, min_weight_g ASC, rate_cents ASC"),
  );

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / SHIPPING</p>
          <h1 className={styles.pageTitle}>Shipping rates</h1>
          <p className={styles.pageLede}>
            Weight-banded rates in dollars, applied by total cart weight at checkout. At least one
            active rate should cover the parcels you actually ship before checkout is enabled.
          </p>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="new-rate-title">
        <h2 id="new-rate-title" className={styles.sectionTitle}>
          Add a rate
        </h2>
        <AdminForm action={saveShippingRate} className={styles.stackForm}>
          <RateFields />
          <div className={styles.formActions}>
            <button type="submit" className="btn btnPrimary">
              Add rate
            </button>
          </div>
        </AdminForm>
      </section>

      {rates.length > 0 ? (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Label</th>
                  <th scope="col">Rate</th>
                  <th scope="col">Weight range</th>
                  <th scope="col">Sort</th>
                  <th scope="col">Active</th>
                </tr>
              </thead>
              <tbody>
                {rates.map((rate) => (
                  <tr key={rate.id}>
                    <td>{rate.label}</td>
                    <td>{formatCents(rate.rate_cents)}</td>
                    <td className={styles.mono}>
                      {rate.min_weight_g}–{rate.max_weight_g} g
                    </td>
                    <td>{rate.sort}</td>
                    <td>
                      <span className={`chip ${rate.active === 1 ? styles.chipActive : styles.chipArchived}`}>
                        {rate.active === 1 ? "active" : "off"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.stackForm}>
            {rates.map((rate) => (
              <details key={rate.id} className={styles.detailsBox}>
                <summary>Edit {rate.label}</summary>
                <AdminForm action={saveShippingRate} className={styles.detailsForm}>
                  <RateFields rate={rate} />
                  <div className={styles.formActions}>
                    <button type="submit" className="btn">
                      Save rate
                    </button>
                  </div>
                </AdminForm>
              </details>
            ))}
          </div>
        </>
      ) : (
        <div className={styles.emptyState}>
          <p>
            No shipping rates yet. Add the bands you will charge, then check the overview checklist
            before enabling checkout in Settings.
          </p>
        </div>
      )}
    </div>
  );
}
