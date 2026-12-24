import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { AddToCartForm } from "@/components/store/AddToCartForm";
import { NotifyForm } from "@/components/store/NotifyForm";
import { Price } from "@/components/store/Price";
import ProductViewTracker from "@/components/store/ProductViewTracker";
import { SpecsTable } from "@/components/store/SpecsTable";
import { StockState } from "@/components/store/StockState";
import styles from "@/components/store/store.module.css";
import { site } from "@/lib/site";
import { attachAvailability } from "@/lib/store/availability";
import { getProductByHandle, mediaUrl, parseSpecs } from "@/lib/store/catalog";
import { getDb } from "@/lib/store/db";
import { departmentPath, getDepartmentById, getVisibleDepartmentByHandle } from "@/lib/store/departments";
import { formatCents } from "@/lib/store/money";
import { storeUrl } from "@/lib/store/urls";
import p from "@/styles/pages.module.css";

type ProductPageProps = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ notify?: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { handle } = await params;

  try {
    const db = await getDb();
    const product = await getProductByHandle(db, handle);
    if (!product) {
      return { title: "Product not found" };
    }
    const description = product.description.trim().slice(0, 160) || undefined;
    const firstImage = mediaUrl(product.media[0]?.r2_key ?? null);
    const imageAlt = product.media[0]?.alt.trim() || product.title;
    const images = firstImage
      ? [{ url: firstImage, alt: imageAlt }]
      : [
          {
            url: "/opengraph-image",
            width: 1200,
            height: 630,
            alt: "Patriotronix — systems, silicon, software",
          },
        ];
    return {
      title: product.title,
      description,
      alternates: { canonical: storeUrl(`/store/products/${product.handle}`) },
      openGraph: {
        title: product.title,
        description,
        url: storeUrl(`/store/products/${product.handle}`),
        images,
      },
      twitter: {
        card: "summary_large_image",
        title: product.title,
        description,
        images: firstImage ? [{ url: firstImage, alt: imageAlt }] : ["/twitter-image"],
      },
    };
  } catch {
    return { title: "Product" };
  }
}

function notifyMessage(
  code: string | undefined,
): { kind: "success" | "alert"; text: string } | null {
  if (code === "ok") {
    return {
      kind: "success",
      text: "You're on the list. We'll email you about this variant when it is back in stock.",
    };
  }
  if (code === "invalid") {
    return {
      kind: "alert",
      text: "Enter a valid email address and try the notify form again.",
    };
  }
  if (code === "blocked") {
    return {
      kind: "alert",
      text: "Verification did not pass. Refresh the page and try the notify form again.",
    };
  }
  if (code === "rate") {
    return {
      kind: "alert",
      text: "Too many notify requests from this connection. Try again in a few minutes.",
    };
  }
  if (code === "error") {
    return {
      kind: "alert",
      text: "That variant could not be saved for a restock alert. Please try again.",
    };
  }
  return null;
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  await connection();

  const { handle } = await params;
  const { notify } = await searchParams;
  const db = await getDb();
  const product = await getProductByHandle(db, handle);

  if (!product) {
    notFound();
  }

  const variantsWithAvailability = await attachAvailability(db, product.variants);
  const activeVariants = variantsWithAvailability.filter((variant) => variant.active === 1);
  const specs = parseSpecs(product.specs_json);
  const prices = activeVariants.map((variant) => variant.price_cents);
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;
  const brand = product.brand.trim();
  const description = product.description.trim();
  const datasheetUrl = mediaUrl(product.datasheet_key);
  const message = notifyMessage(notify);
  const firstCollection = product.collections[0];
  const firstDepartmentRow = firstCollection?.department_id
    ? await getDepartmentById(db, firstCollection.department_id)
    : null;
  const visibleDepartment = firstDepartmentRow
    ? await getVisibleDepartmentByHandle(db, firstDepartmentRow.handle)
    : null;
  const galleryItems = product.media.flatMap((item) => {
    const src = mediaUrl(item.r2_key);
    return src ? [{ id: item.id, src, alt: item.alt.trim() || product.title }] : [];
  });
  const boxLines = splitLines(product.box_contents);
  const origin = `https://${site.domain}`;
  const productUrl = `${origin}/store/products/${product.handle}`;
  const originCountries = [
    ...new Set(
      activeVariants
        .map(() => product.country_of_origin.trim())
        .filter((value) => value !== ""),
    ),
  ];
  const supplierNames = [
    ...new Set(
      activeVariants
        .map((variant) => (variant.fulfilment === "supplier" ? variant.supplier_name?.trim() : ""))
        .filter((value): value is string => Boolean(value)),
    ),
  ];

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    url: productUrl,
    ...(description ? { description } : {}),
    ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
    ...(galleryItems.length > 0
      ? { image: galleryItems.map((item) => `${origin}${item.src}`) }
      : {}),
    ...(product.country_of_origin.trim()
      ? { countryOfOrigin: product.country_of_origin.trim() }
      : {}),
    ...(specs.length > 0
      ? { additionalProperty: specs.map((entry) => ({ "@type": "PropertyValue", name: entry.name, value: entry.value })) }
      : {}),
    ...(activeVariants.length > 0
      ? {
          offers: activeVariants.map((variant) => ({
            "@type": "Offer",
            sku: variant.sku,
            url: productUrl,
            priceCurrency: "USD",
            price: (variant.price_cents / 100).toFixed(2),
            availability:
              variant.available > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
          })),
        }
      : {}),
  };

  return (
    <div className={styles.page}>
      <ProductViewTracker handle={product.handle} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="container">
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <ol>
            <li>
              <Link href="/store">Store</Link>
            </li>
            {visibleDepartment ? (
              <li>
                <Link href={departmentPath(visibleDepartment.handle)}>
                  {visibleDepartment.title}
                </Link>
              </li>
            ) : null}
            {firstCollection ? (
              <li>
                <Link href={`/store/collections/${firstCollection.handle}`}>
                  {firstCollection.title}
                </Link>
              </li>
            ) : null}
            <li aria-current="page">{product.title}</li>
          </ol>
        </nav>

        <div className={styles.detailGrid}>
          <div>
            {galleryItems.length > 0 ? (
              <ul className={styles.gallery} aria-label={`Photos of ${product.title}`}>
                {galleryItems.map((item, index) => (
                  <li key={item.id} className={styles.galleryFigure}>
                    {/* Plain img with dimensions: optimisation is unavailable on Workers. */}
                    <img
                      className={styles.galleryImage}
                      src={item.src}
                      alt={item.alt}
                      width={1200}
                      height={900}
                      loading={index === 0 ? "eager" : "lazy"}
                      fetchPriority={index === 0 ? "high" : undefined}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.galleryPlaceholder}>No photo has been listed for this product</div>
            )}
          </div>

          <div>
            {brand ? <p className={styles.detailBrand}>{brand}</p> : null}
            <h1 className={styles.detailTitle}>{product.title}</h1>

            <p className={styles.detailPrice}>
              {minPrice !== null && maxPrice !== null && minPrice !== maxPrice ? (
                <span className={styles.price}>
                  <span className={styles.pricePrefix}>From</span> {formatCents(minPrice)}
                  <span aria-hidden="true"> – </span>
                  {formatCents(maxPrice)}
                </span>
              ) : (
                <Price cents={minPrice} />
              )}
            </p>

            {message ? (
              <div className={`${styles.messageStack} ${styles.detailMessage}`}>
                <p
                  className={message.kind === "success" ? styles.success : styles.alert}
                  role={message.kind === "success" ? "status" : "alert"}
                >
                  {message.text}
                </p>
              </div>
            ) : null}

            <div className={styles.variantList}>
              {activeVariants.length === 0 ? (
                <div className={styles.variantCard}>
                  <h2 className={styles.variantTitle}>Not currently purchasable</h2>
                  <p className={styles.note}>
                    No purchasable variant is currently listed for this product.
                  </p>
                </div>
              ) : (
                activeVariants.map((variant) => {
                  const showVariantTitle = activeVariants.length > 1;
                  const itemName = [product.title, variant.title !== "Default" ? variant.title : undefined]
                    .filter(Boolean)
                    .join(" ");
                  const available = variant.available;

                  return (
                    <article key={variant.id} className={styles.variantCard}>
                      {showVariantTitle ? (
                        <h2 className={styles.variantTitle}>{variant.title}</h2>
                      ) : null}

                      <div className={styles.variantMeta}>
                        <span>SKU {variant.sku}</span>
                        <Price cents={variant.price_cents} />
                        <StockState stock={available} />
                      </div>

                      {variant.bundle_components && variant.bundle_components.length > 0 ? (
                        <div>
                          <p className={styles.meta}>Bundle includes:</p>
                          <ul className={styles.detailList}>
                            {variant.bundle_components.map((component) => (
                              <li key={component.component_variant_id}>
                                {component.qty} × {component.component_product_title} —{" "}
                                {component.component_title} ({component.component_sku})
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {available > 0 ? (
                        <AddToCartForm
                          variantId={variant.id}
                          productTitle={product.title}
                          variantTitle={variant.title}
                          stock={available}
                        />
                      ) : (
                        <NotifyForm
                          variantId={variant.id}
                          handle={product.handle}
                          productTitle={product.title}
                          variantTitle={variant.title}
                        />
                      )}

                      <p className={styles.meta}>
                        Supplier of record:{" "}
                        {variant.fulfilment === "supplier"
                          ? (variant.supplier_name ?? "supplier on file")
                          : "Patriotronix (self-fulfilled)"}
                      </p>
                      <p className={styles.note}>
                        {itemName ? `${itemName}: ` : ""}Stock is the count recorded for this
                        variant, after open checkout holds.{" "}
                        {available > 0
                          ? "Sold-out variants offer a restock alert instead of a purchase button."
                          : "Join the restock list and we will email once when it returns."}
                      </p>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className={styles.infoGrid}>
          <section aria-labelledby="product-description">
            <h2 className={styles.sectionHead} id="product-description">
              About this product
            </h2>
            {description ? (
              <p className={styles.description}>{description}</p>
            ) : (
              <p className={p.note}>No description has been listed for this product yet.</p>
            )}

            {datasheetUrl ? (
              <p className={styles.datasheetRow}>
                <a className={styles.datasheetLink} href={datasheetUrl}>
                  Datasheet for {product.title}
                </a>
              </p>
            ) : null}
          </section>

          <section aria-labelledby="product-specs">
            <h2 className={styles.sectionHead} id="product-specs">
              Specifications
            </h2>
            {specs.length > 0 ? (
              <SpecsTable specs={specs} />
            ) : (
              <p className={p.note}>No specifications have been listed for this product yet.</p>
            )}
          </section>

          <section aria-labelledby="product-box">
            <h2 className={styles.sectionHead} id="product-box">
              What&apos;s in the box
            </h2>
            {boxLines.length > 0 ? (
              <ul className={styles.detailList}>
                {boxLines.map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className={p.note}>Box contents have not been listed for this product yet.</p>
            )}
          </section>

          <section aria-labelledby="product-compatibility">
            <h2 className={styles.sectionHead} id="product-compatibility">
              Compatibility
            </h2>
            {product.compatibility_notes.trim() ? (
              <p className={styles.description}>{product.compatibility_notes.trim()}</p>
            ) : (
              <p className={p.note}>Compatibility notes have not been listed for this product yet.</p>
            )}
          </section>

          <section aria-labelledby="product-shipping">
            <h2 className={styles.sectionHead} id="product-shipping">
              Shipping &amp; returns
            </h2>
            <p className={styles.description}>
              Shipping options and tax are calculated at checkout from the weight of the items and
              the delivery address. Returns follow the store policy; the current policy is a draft
              pending counsel and is not yet in force.
            </p>
            <p className={styles.note}>
              <Link href="/legal/store">Read the store policy draft</Link>
            </p>
          </section>

          <section aria-labelledby="product-facts">
            <h2 className={styles.sectionHead} id="product-facts">
              Product facts
            </h2>
            <dl className={styles.factList}>
              <div>
                <dt>Country of origin</dt>
                <dd>
                  {originCountries.length > 0 ? originCountries.join(", ") : "Not listed yet"}
                </dd>
              </div>
              <div>
                <dt>HS code</dt>
                <dd>{product.hs_code.trim() || "Not listed yet"}</dd>
              </div>
              <div>
                <dt>Supplier of record</dt>
                <dd>
                  {supplierNames.length > 0
                    ? supplierNames.join(", ")
                    : "Patriotronix (self-fulfilled)"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
