import { formatCents } from "@/lib/store/money";

import styles from "./store.module.css";

type PriceProps = {
  cents: number | null;
  prefix?: string;
  className?: string;
};

export function Price({ cents, prefix, className }: PriceProps) {
  const classNames = [styles.price, className].filter(Boolean).join(" ");

  if (cents === null) {
    return <span className={classNames}>Price not listed</span>;
  }

  return (
    <span className={classNames}>
      {prefix ? (
        <>
          <span className={styles.pricePrefix}>{prefix.trim()}</span>{" "}
        </>
      ) : null}
      {formatCents(cents)}
    </span>
  );
}
