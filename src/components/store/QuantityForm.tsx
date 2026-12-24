import { setQtyAction } from "@/app/store/actions";

import styles from "./store.module.css";

type QuantityFormProps = {
  variantId: string;
  qty: number;
  itemName?: string;
};

function fieldId(variantId: string): string {
  return `qty-${variantId.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

export function QuantityForm({ variantId, qty, itemName }: QuantityFormProps) {
  const id = fieldId(variantId);
  const label = itemName ? `Quantity for ${itemName}` : "Quantity";

  return (
    <form action={setQtyAction} className={styles.inlineForm}>
      <input type="hidden" name="variant_id" value={variantId} />
      <div className={styles.field}>
        <label className={styles.label} htmlFor={id}>
          {label}
        </label>
        <input
          className={`${styles.input} ${styles.qtyInput}`}
          id={id}
          name="qty"
          type="number"
          min={0}
          max={99}
          step={1}
          defaultValue={qty}
          inputMode="numeric"
          required
        />
      </div>
      <button
        className="btn"
        type="submit"
        aria-label={itemName ? `Update quantity for ${itemName}` : undefined}
      >
        Update
      </button>
    </form>
  );
}
