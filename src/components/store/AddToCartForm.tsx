import { addToCartAction } from "@/app/store/actions";

import styles from "./store.module.css";

type AddToCartFormProps = {
  variantId: string;
  productTitle?: string;
  variantTitle?: string;
  stock?: number | null;
};

function fieldId(variantId: string): string {
  return `add-qty-${variantId.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

export function AddToCartForm({ variantId, productTitle, variantTitle, stock }: AddToCartFormProps) {
  const id = fieldId(variantId);
  const maxQty = stock !== null && stock !== undefined && stock > 0 ? Math.min(stock, 99) : 99;
  const itemName = [productTitle, variantTitle && variantTitle !== "Default" ? variantTitle : undefined]
    .filter(Boolean)
    .join(" ");
  const label = itemName ? `Quantity for ${itemName}` : "Quantity";

  return (
    <form action={addToCartAction} className={styles.inlineForm}>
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
          min={1}
          max={maxQty}
          step={1}
          defaultValue={1}
          inputMode="numeric"
          required
        />
      </div>
      <button
        className="btn btnPrimary"
        type="submit"
        aria-label={itemName ? `Add ${itemName} to cart` : undefined}
      >
        Add to cart
      </button>
    </form>
  );
}
