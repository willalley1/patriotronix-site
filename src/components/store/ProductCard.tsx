import Link from "next/link";

import { mediaUrl, type ProductCard as ProductCardData } from "@/lib/store/catalog";

import { Price } from "./Price";
import { StockState } from "./StockState";
import styles from "./store.module.css";

type ProductCardProps = {
  product: ProductCardData;
};

export function ProductCard({ product }: ProductCardProps) {
  const imageUrl = mediaUrl(product.image_key);
  const productHref = `/store/products/${product.handle}`;
  const brand = product.brand.trim();
  const description = product.description.trim();

  return (
    <article className={styles.card}>
      <div className={styles.cardImageWrap}>
        {imageUrl ? (
          <Link className={styles.cardImageLink} href={productHref} aria-label={`View ${product.title}`}>
            {/* Plain img: Next image optimisation is not available on Workers. */}
            <img
              className={styles.cardImage}
              src={imageUrl}
              alt={product.image_alt?.trim() || product.title}
              width={800}
              height={600}
              loading="lazy"
            />
          </Link>
        ) : (
          <div className={styles.cardPlaceholder}>No photo listed</div>
        )}
      </div>

      <div className={styles.cardBody}>
        {brand ? <p className={styles.cardBrand}>{brand}</p> : null}
        <h3 className={styles.cardTitle}>
          <Link href={productHref}>{product.title}</Link>
        </h3>
        {description ? <p className={styles.cardText}>{description}</p> : null}

        <div className={styles.cardFoot}>
          <Price cents={product.min_price_cents} prefix="From" />
          <StockState stock={product.stock_total ?? 0} />
        </div>

        <Link className={styles.cardLink} href={productHref}>
          View product <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
