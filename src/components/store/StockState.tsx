import styles from "./store.module.css";

type StockStateProps = {
  stock: number | null;
  className?: string;
};

export function StockState({ stock, className }: StockStateProps) {
  const state = stock === null ? "unknown" : stock > 0 ? "in" : "out";
  const label =
    stock === null ? "Stock not listed" : stock > 0 ? `In stock — ${stock} available` : "Sold out";
  const classNames = [styles.stock, className].filter(Boolean).join(" ");

  return (
    <span className={classNames} data-state={state}>
      <span className={styles.stockDot} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
