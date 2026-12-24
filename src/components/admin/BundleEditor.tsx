"use client";

import { useActionState, useState } from "react";

import { saveBundle, type ActionState } from "@/app/admin/actions";
import type { ComponentChoice } from "@/lib/store/catalog";

import styles from "./admin.module.css";

type BundleRow = {
  bundle_variant_id: string;
  component_variant_id: string;
  qty: number;
};

type Row = { key: string; component_variant_id: string; qty: string };

type BundleEditorProps = {
  choices: ComponentChoice[];
  bundles: BundleRow[];
};

const initialState: ActionState = {};

function rowsFor(bundleId: string, bundles: BundleRow[]): Row[] {
  return bundles
    .filter((row) => row.bundle_variant_id === bundleId)
    .map((row, index) => ({
      key: `${row.component_variant_id}-${index}`,
      component_variant_id: row.component_variant_id,
      qty: String(row.qty),
    }));
}

function choiceLabel(choice: ComponentChoice): string {
  return `${choice.product_title} — ${choice.title} (${choice.sku}, stock ${choice.stock})`;
}

export default function BundleEditor({ choices, bundles }: BundleEditorProps) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (_prevState, formData) => saveBundle(formData),
    initialState,
  );
  const [bundleId, setBundleId] = useState(bundles[0]?.bundle_variant_id ?? "");
  const [rows, setRows] = useState<Row[]>(() => rowsFor(bundles[0]?.bundle_variant_id ?? "", bundles));
  const [counter, setCounter] = useState(1);
  const nextKey = (): string => {
    setCounter((value) => value + 1);
    return `row-${counter}`;
  };

  if (choices.length === 0) {
    return (
      <p className={styles.sectionText}>
        No variants exist yet. Create a product with at least two stocked variants before building
        a bundle.
      </p>
    );
  }

  const componentsJson = JSON.stringify(
    rows
      .filter((row) => row.component_variant_id.trim() !== "")
      .map((row) => ({
        component_variant_id: row.component_variant_id,
        qty: Number(row.qty || "1"),
      })),
  );

  return (
    <form action={formAction} aria-busy={pending} className={styles.stackForm}>
      {state.error ? (
        <p role="alert" className={styles.errorBox}>
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className={styles.okBox}>
          {state.ok}
        </p>
      ) : null}

      <input type="hidden" name="components" value={componentsJson} readOnly />

      <div className={styles.field}>
        <label className={styles.label} htmlFor="bundle-variant">
          Bundle variant *
        </label>
        <select
          id="bundle-variant"
          name="bundle_variant_id"
          className={styles.input}
          required
          value={bundleId}
          onChange={(event) => {
            const next = event.target.value;
            setBundleId(next);
            setRows(rowsFor(next, bundles));
          }}
        >
          <option value="">Choose a variant…</option>
          {choices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choiceLabel(choice)}
            </option>
          ))}
        </select>
        <p className={styles.helpText}>
          Pick the variant customers buy as the bundle. It has no stock of its own; availability is
          the lowest whole number its component stock can make. Set the bundle price on the
          product edit page. The variant does not need its own stock count.
        </p>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Components</legend>
        {rows.length === 0 ? (
          <p className={styles.smallMuted}>
            No components yet. This variant currently uses its own stock as a regular variant.
          </p>
        ) : (
          <div className={styles.repeatList}>
            {rows.map((row, index) => (
              <div key={row.key} className={styles.repeatCard}>
                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`component-${row.key}`}>
                      Component {index + 1} *
                    </label>
                    <select
                      id={`component-${row.key}`}
                      className={styles.input}
                      value={row.component_variant_id}
                      onChange={(event) =>
                        setRows((prev) =>
                          prev.map((item) =>
                            item.key === row.key
                              ? { ...item, component_variant_id: event.target.value }
                              : item,
                          ),
                        )
                      }
                    >
                      <option value="">Choose a component…</option>
                      {choices
                        .filter((choice) => choice.id !== bundleId)
                        .map((choice) => (
                          <option key={choice.id} value={choice.id}>
                            {choiceLabel(choice)}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`qty-${row.key}`}>
                      Quantity per bundle *
                    </label>
                    <input
                      id={`qty-${row.key}`}
                      type="number"
                      min={1}
                      max={99}
                      step={1}
                      className={styles.input}
                      value={row.qty}
                      onChange={(event) =>
                        setRows((prev) =>
                          prev.map((item) =>
                            item.key === row.key ? { ...item, qty: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </div>
                </div>
                <div className={styles.formActions}>
                  <button
                    type="button"
                    className={`btn ${styles.btnSm} ${styles.btnDanger}`}
                    onClick={() => setRows((prev) => prev.filter((item) => item.key !== row.key))}
                  >
                    Remove component
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className={styles.formActions}>
          <button
            type="button"
            className={`btn ${styles.btnSm}`}
            onClick={() => {
              const used = new Set(rows.map((row) => row.component_variant_id));
              const firstFree =
                choices.find((choice) => choice.id !== bundleId && !used.has(choice.id))?.id ?? "";
              setRows((prev) => [
                ...prev,
                { key: nextKey(), component_variant_id: firstFree, qty: "1" },
              ]);
            }}
          >
            Add component
          </button>
        </div>
      </fieldset>

      <div className={styles.formActions}>
        <button type="submit" className="btn btnPrimary" disabled={pending || !bundleId}>
          {pending ? "Saving…" : "Save bundle components"}
        </button>
        <button
          type="submit"
          name="intent"
          value="clear"
          className={`btn ${styles.btnDanger}`}
          disabled={pending || !bundleId}
        >
          Clear components
        </button>
        <p className={styles.helpText}>
          Do not create placeholder bundle products. Create a bundle only with real stock and a
          real bundle price.
        </p>
      </div>
    </form>
  );
}
