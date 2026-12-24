"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";

import { saveProduct, type ProductFormState } from "@/app/admin/actions";
import { centsToInput } from "@/lib/store/money";
import type {
  CollectionRow,
  Fulfilment,
  ProductStatus,
  ProductWithRelations,
  SupplierRow,
} from "@/lib/store/types";

import styles from "./admin.module.css";

type SpecState = { localId: string; name: string; value: string };

type VariantState = {
  localId: string;
  id?: string;
  sku: string;
  title: string;
  price: string;
  cost: string;
  stock: string;
  weight_g: string;
  fulfilment: Fulfilment;
  supplier_id: string;
  supplier_sku: string;
  is_digital: boolean;
  active: boolean;
};

type ProductFormProps = {
  product?: ProductWithRelations | null;
  collections: CollectionRow[];
  suppliers: SupplierRow[];
  initialSpecs?: { name: string; value: string }[];
};

function slugifyClient(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function emptyVariant(localId: string): VariantState {
  return {
    localId,
    sku: "",
    title: "Default",
    price: "",
    cost: "0.00",
    stock: "0",
    weight_g: "0",
    fulfilment: "self",
    supplier_id: "",
    supplier_sku: "",
    is_digital: false,
    active: true,
  };
}

const initialState: ProductFormState = {};

export default function ProductForm({
  product,
  collections,
  suppliers,
  initialSpecs,
}: ProductFormProps) {
  const idCounter = useRef(1000);
  const nextLocalId = (prefix: string): string => {
    idCounter.current += 1;
    return `${prefix}-${idCounter.current}`;
  };

  const [state, formAction, pending] = useActionState<ProductFormState, FormData>(
    saveProduct,
    initialState,
  );

  const [title, setTitle] = useState(product?.title ?? "");
  const [handle, setHandle] = useState(product?.handle ?? "");
  const [handleTouched, setHandleTouched] = useState(Boolean(product));
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "draft");
  const [boxContents, setBoxContents] = useState(product?.box_contents ?? "");
  const [compatibilityNotes, setCompatibilityNotes] = useState(
    product?.compatibility_notes ?? "",
  );
  const [countryOfOrigin, setCountryOfOrigin] = useState(product?.country_of_origin ?? "");
  const [hsCode, setHsCode] = useState(product?.hs_code ?? "");
  const [featured, setFeatured] = useState(product?.featured === 1);

  const [specs, setSpecs] = useState<SpecState[]>(() =>
    (initialSpecs ?? []).map((spec, index) => ({
      localId: `spec-initial-${index}`,
      name: spec.name,
      value: spec.value,
    })),
  );

  const [variants, setVariants] = useState<VariantState[]>(() =>
    product && product.variants.length > 0
      ? product.variants.map((variant, index) => ({
          localId: variant.id || `variant-initial-${index}`,
          id: variant.id,
          sku: variant.sku,
          title: variant.title,
          price: centsToInput(variant.price_cents),
          cost: centsToInput(variant.cost_cents),
          stock: String(variant.stock),
          weight_g: String(variant.weight_g),
          fulfilment: variant.fulfilment,
          supplier_id: variant.supplier_id ?? "",
          supplier_sku: variant.supplier_sku ?? "",
          is_digital: variant.is_digital === 1,
          active: variant.active === 1,
        }))
      : [emptyVariant("variant-initial-0")],
  );

  const selectedCollectionIds = new Set((product?.collections ?? []).map((c) => c.id));
  // After a successful create the server returns the new id; keep it in the
  // hidden field so saving again updates that product instead of duplicating it.
  const hiddenProductId = product?.id ?? state.productId ?? "";

  const specsJson = JSON.stringify(
    specs
      .filter((spec) => spec.name.trim() !== "")
      .map((spec) => ({ name: spec.name.trim(), value: spec.value.trim() })),
  );
  const variantsJson = JSON.stringify(
    variants
      .filter(
        (variant) =>
          !(
            variant.sku.trim() === "" &&
            variant.title.trim() === "" &&
            variant.price.trim() === ""
          ),
      )
      .map((variant) => ({
        id: variant.id || undefined,
        sku: variant.sku.trim(),
        title: variant.title.trim() || "Default",
        price: variant.price.trim(),
        cost: variant.cost.trim() === "" ? "0" : variant.cost.trim(),
        stock: Number(variant.stock || "0"),
        weight_g: variant.is_digital ? 0 : Number(variant.weight_g || "0"),
        fulfilment: variant.fulfilment,
        supplier_id:
          variant.fulfilment === "supplier" && variant.supplier_id.trim() !== ""
            ? variant.supplier_id.trim()
            : null,
        supplier_sku:
          variant.fulfilment === "supplier" && variant.supplier_sku.trim() !== ""
            ? variant.supplier_sku.trim()
            : null,
        is_digital: variant.is_digital,
        active: variant.active,
      })),
  );

  const fieldError = (key: string): string | undefined => state.fieldErrors?.[key];

  return (
    <form action={formAction} encType="multipart/form-data" aria-busy={pending}>
      <div className={styles.stackForm}>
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

        <input type="hidden" name="id" value={hiddenProductId} readOnly />
        <input type="hidden" name="specs" value={specsJson} readOnly />
        <input type="hidden" name="variants" value={variantsJson} readOnly />

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Product details</legend>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-title">
                Title *
              </label>
              <input
                id="product-title"
                name="title"
                className={styles.input}
                value={title}
                maxLength={160}
                required
                onChange={(event) => {
                  const value = event.target.value;
                  setTitle(value);
                  if (!handleTouched) {
                    setHandle(slugifyClient(value));
                  }
                }}
              />
              {fieldError("title") ? (
                <p className={styles.errorText}>{fieldError("title")}</p>
              ) : null}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-handle">
                Handle *
              </label>
              <input
                id="product-handle"
                name="handle"
                className={`${styles.input} ${styles.inputMono}`}
                value={handle}
                maxLength={120}
                required
                onChange={(event) => {
                  setHandleTouched(true);
                  setHandle(event.target.value);
                }}
              />
              <p className={styles.helpText}>
                Lowercase letters, numbers and single dashes. This is the web address slug and
                must be unique.
              </p>
              {fieldError("handle") ? (
                <p className={styles.errorText}>{fieldError("handle")}</p>
              ) : null}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-brand">
                Brand
              </label>
              <input
                id="product-brand"
                name="brand"
                className={styles.input}
                value={brand}
                maxLength={80}
                onChange={(event) => setBrand(event.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-status">
                Status *
              </label>
              <select
                id="product-status"
                name="status"
                className={styles.input}
                value={status}
                onChange={(event) => setStatus(event.target.value as ProductStatus)}
              >
                <option value="draft">Draft — not visible in the store</option>
                <option value="active">Active — visible in the store</option>
                <option value="archived">Archived — removed from the store</option>
              </select>
              <p className={styles.helpText}>
                Active requires the full data standard: description, 5+ specs, 3+ images, a
                datasheet, variant weights, box contents, compatibility notes, country of origin
                and HS code.
              </p>
            </div>

            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.checkRow} htmlFor="product-featured">
                <input
                  id="product-featured"
                  type="checkbox"
                  name="featured"
                  checked={featured}
                  onChange={(event) => setFeatured(event.target.checked)}
                />
                <span>Feature this product on the storefront and home shelf</span>
              </label>
            </div>

            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.label} htmlFor="product-description">
                Description
              </label>
              <textarea
                id="product-description"
                name="description"
                className={styles.input}
                value={description}
                rows={8}
                maxLength={20000}
                onChange={(event) => setDescription(event.target.value)}
              />
              <p className={styles.helpText}>
                Plain text. Put compatibility notes and caveats here — voltage levels, level
                shifting, known quirks.
              </p>
            </div>
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Store data standard</legend>
          <p className={styles.helpText}>
            Shown on the product page and used to decide whether a product can be Active. Write
            real facts only; leave unknown fields blank and keep the product in Draft.
          </p>
          <div className={styles.formGrid}>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.label} htmlFor="product-box-contents">
                What’s in the box
              </label>
              <textarea
                id="product-box-contents"
                name="box_contents"
                className={styles.input}
                value={boxContents}
                rows={3}
                maxLength={4000}
                onChange={(event) => setBoxContents(event.target.value)}
              />
              <p className={styles.helpText}>
                List every included item and quantity. One item per line reads best.
              </p>
              {fieldError("box_contents") ? (
                <p className={styles.errorText}>{fieldError("box_contents")}</p>
              ) : null}
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.label} htmlFor="product-compatibility">
                Compatibility notes
              </label>
              <textarea
                id="product-compatibility"
                name="compatibility_notes"
                className={styles.input}
                value={compatibilityNotes}
                rows={3}
                maxLength={4000}
                onChange={(event) => setCompatibilityNotes(event.target.value)}
              />
              <p className={styles.helpText}>
                State what it works with and what it does not. No unsupported guarantees.
              </p>
              {fieldError("compatibility_notes") ? (
                <p className={styles.errorText}>{fieldError("compatibility_notes")}</p>
              ) : null}
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-origin">
                Country of origin
              </label>
              <input
                id="product-origin"
                name="country_of_origin"
                className={styles.input}
                value={countryOfOrigin}
                maxLength={120}
                onChange={(event) => setCountryOfOrigin(event.target.value)}
              />
              {fieldError("country_of_origin") ? (
                <p className={styles.errorText}>{fieldError("country_of_origin")}</p>
              ) : null}
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="product-hs">
                HS code
              </label>
              <input
                id="product-hs"
                name="hs_code"
                className={`${styles.input} ${styles.inputMono}`}
                value={hsCode}
                maxLength={40}
                onChange={(event) => setHsCode(event.target.value)}
              />
              <p className={styles.helpText}>Customs harmonized code for export paperwork.</p>
              {fieldError("hs_code") ? (
                <p className={styles.errorText}>{fieldError("hs_code")}</p>
              ) : null}
            </div>
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Collections</legend>
          {collections.length > 0 ? (
            <div className={styles.stackForm}>
              {collections.map((collection) => (
                <label key={collection.id} className={styles.checkRow} htmlFor={`col-${collection.id}`}>
                  <input
                    id={`col-${collection.id}`}
                    type="checkbox"
                    name="collections"
                    value={collection.id}
                    defaultChecked={selectedCollectionIds.has(collection.id)}
                  />
                  <span>
                    {collection.title}{" "}
                    <span className={styles.muted}>({collection.handle})</span>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p className={styles.sectionText}>No collections exist yet.</p>
          )}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Specifications</legend>
          <p className={styles.helpText}>
            Name/value pairs shown on the product page, e.g. Voltage — 3.3 V. Blank names are
            skipped.
          </p>
          <div className={styles.repeatList}>
            {specs.map((spec) => (
              <div key={spec.localId} className={styles.specRow}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={`spec-name-${spec.localId}`}>
                    Spec name
                  </label>
                  <input
                    id={`spec-name-${spec.localId}`}
                    className={styles.input}
                    value={spec.name}
                    maxLength={64}
                    onChange={(event) =>
                      setSpecs((prev) =>
                        prev.map((row) =>
                          row.localId === spec.localId
                            ? { ...row, name: event.target.value }
                            : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor={`spec-value-${spec.localId}`}>
                    Value
                  </label>
                  <input
                    id={`spec-value-${spec.localId}`}
                    className={styles.input}
                    value={spec.value}
                    maxLength={300}
                    onChange={(event) =>
                      setSpecs((prev) =>
                        prev.map((row) =>
                          row.localId === spec.localId
                            ? { ...row, value: event.target.value }
                            : row,
                        ),
                      )
                    }
                  />
                </div>
                <button
                  type="button"
                  className={`btn ${styles.btnSm} ${styles.btnDanger}`}
                  onClick={() =>
                    setSpecs((prev) => prev.filter((row) => row.localId !== spec.localId))
                  }
                >
                  Remove spec
                </button>
              </div>
            ))}
          </div>
          <div className={styles.formActions}>
            <button
              type="button"
              className={`btn ${styles.btnSm}`}
              onClick={() =>
                setSpecs((prev) => [
                  ...prev,
                  { localId: nextLocalId("spec"), name: "", value: "" },
                ])
              }
            >
              Add spec
            </button>
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Variants *</legend>
          <p className={styles.helpText}>
            At least one variant. Prices and costs are in dollars and saved as cents. A variant
            removed here that past orders reference is deactivated, not deleted.
          </p>
          <div className={styles.repeatList}>
            {variants.map((variant, index) => (
              <div key={variant.localId} className={styles.repeatCard}>
                <div className={styles.repeatHead}>
                  <span className={styles.repeatTitle}>
                    Variant {index + 1}
                    {variant.sku ? ` · ${variant.sku}` : ""}
                  </span>
                  <button
                    type="button"
                    className={`btn ${styles.btnSm} ${styles.btnDanger}`}
                    disabled={variants.length <= 1}
                    onClick={() =>
                      setVariants((prev) =>
                        prev.filter((row) => row.localId !== variant.localId),
                      )
                    }
                  >
                    Remove variant
                  </button>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-title-${variant.localId}`}>
                      Variant title *
                    </label>
                    <input
                      id={`var-title-${variant.localId}`}
                      className={styles.input}
                      value={variant.title}
                      maxLength={120}
                      placeholder="Default"
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, title: event.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-sku-${variant.localId}`}>
                      SKU *
                    </label>
                    <input
                      id={`var-sku-${variant.localId}`}
                      className={`${styles.input} ${styles.inputMono}`}
                      value={variant.sku}
                      maxLength={64}
                      placeholder="PTR-0001"
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, sku: event.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                    <p className={styles.helpText}>Unique across the whole store.</p>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-price-${variant.localId}`}>
                      Price (dollars) *
                    </label>
                    <input
                      id={`var-price-${variant.localId}`}
                      className={styles.input}
                      value={variant.price}
                      inputMode="decimal"
                      placeholder="12.34"
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, price: event.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-cost-${variant.localId}`}>
                      Cost (dollars)
                    </label>
                    <input
                      id={`var-cost-${variant.localId}`}
                      className={styles.input}
                      value={variant.cost}
                      inputMode="decimal"
                      placeholder="0.00"
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, cost: event.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                    <p className={styles.helpText}>What it costs you. Never shown to buyers.</p>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-stock-${variant.localId}`}>
                      {variant.id ? "Stock on hand (managed in Inventory)" : "Opening stock"}
                    </label>
                    <input
                      id={`var-stock-${variant.localId}`}
                      type="number"
                      min={0}
                      step={1}
                      className={styles.input}
                      value={variant.stock}
                      readOnly={Boolean(variant.id)}
                      aria-readonly={Boolean(variant.id)}
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, stock: event.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                    <p className={styles.helpText}>
                      {variant.id
                        ? "Existing stock does not change here. Use Inventory so every change is audited and sales are never overwritten."
                        : "Used only when this variant is first created."}
                    </p>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-weight-${variant.localId}`}>
                      Weight (grams)
                    </label>
                    <input
                      id={`var-weight-${variant.localId}`}
                      type="number"
                      min={0}
                      step={1}
                      className={styles.input}
                      value={variant.weight_g}
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, weight_g: event.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                    <p className={styles.helpText}>Used to pick the shipping rate at checkout.</p>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-fulfil-${variant.localId}`}>
                      Fulfilment *
                    </label>
                    <select
                      id={`var-fulfil-${variant.localId}`}
                      className={styles.input}
                      value={variant.fulfilment}
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? {
                                  ...row,
                                  fulfilment: event.target.value as Fulfilment,
                                }
                              : row,
                          ),
                        )
                      }
                    >
                      <option value="self">Fulfil myself</option>
                      <option value="supplier">Supplier fulfils</option>
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-supplier-${variant.localId}`}>
                      Supplier
                    </label>
                    <select
                      id={`var-supplier-${variant.localId}`}
                      className={styles.input}
                      value={variant.supplier_id}
                      disabled={variant.fulfilment !== "supplier"}
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, supplier_id: event.target.value }
                              : row,
                          ),
                        )
                      }
                    >
                      <option value="">No supplier</option>
                      {suppliers.map((supplier) => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.name}
                        </option>
                      ))}
                    </select>
                    <p className={styles.helpText}>
                      Required when the supplier fulfils; ignored for self-fulfilled variants.
                    </p>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`var-sup-sku-${variant.localId}`}>
                      Supplier SKU / R2 key
                    </label>
                    <input
                      id={`var-sup-sku-${variant.localId}`}
                      className={styles.input}
                      value={variant.supplier_sku}
                      disabled={variant.fulfilment !== "supplier"}
                      maxLength={240}
                      placeholder={
                        variant.is_digital ? "downloads/file.zip" : "Vendor SKU or variant ID"
                      }
                      onChange={(event) =>
                        setVariants((prev) =>
                          prev.map((row) =>
                            row.localId === variant.localId
                              ? { ...row, supplier_sku: event.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                    <p className={styles.helpText}>
                      {variant.is_digital
                        ? "R2 object key inside the MEDIA bucket for digital-r2 downloads."
                        : "External SKU / variant ID sent to the supplier API on fulfillment."}
                    </p>
                  </div>
                </div>

                <label className={styles.checkRow} htmlFor={`var-digital-${variant.localId}`}>
                  <input
                    id={`var-digital-${variant.localId}`}
                    type="checkbox"
                    checked={variant.is_digital}
                    onChange={(event) =>
                      setVariants((prev) =>
                        prev.map((row) =>
                          row.localId === variant.localId
                            ? {
                                ...row,
                                is_digital: event.target.checked,
                                weight_g: event.target.checked ? "0" : row.weight_g,
                              }
                            : row,
                        ),
                      )
                    }
                  />
                  <span>
                    Digital download (0g weight, skips physical shipping when cart is digital-only)
                  </span>
                </label>

                <label className={styles.checkRow} htmlFor={`var-active-${variant.localId}`}>
                  <input
                    id={`var-active-${variant.localId}`}
                    type="checkbox"
                    checked={variant.active}
                    onChange={(event) =>
                      setVariants((prev) =>
                        prev.map((row) =>
                          row.localId === variant.localId
                            ? { ...row, active: event.target.checked }
                            : row,
                        ),
                      )
                    }
                  />
                  <span>Active — can be bought when the product is active and in stock</span>
                </label>
              </div>
            ))}
          </div>
          <div className={styles.formActions}>
            <button
              type="button"
              className={`btn ${styles.btnSm}`}
              onClick={() =>
                setVariants((prev) => [...prev, emptyVariant(nextLocalId("variant"))])
              }
            >
              Add variant
            </button>
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Images</legend>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="product-media">
              Add images
            </label>
            <input
              id="product-media"
              type="file"
              name="media"
              className={styles.input}
              multiple
              accept="image/*"
            />
            <p className={styles.helpText}>
              Images only, up to 10 files at 10 MB each. New images are appended after the
              existing ones and start with alt text taken from the file name — edit it below.
            </p>
          </div>

          {product && product.media.length > 0 ? (
            <div className={styles.mediaList}>
              {product.media.map((media) => (
                <div key={media.id} className={styles.mediaItem}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin thumb served from R2 via /media */}
                  <img
                    className={styles.thumb}
                    src={`/media/${media.r2_key}`}
                    alt={media.alt || "Product image"}
                  />
                  <div className={styles.mediaFields}>
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor={`media-alt-${media.id}`}>
                        Alt text
                      </label>
                      <input
                        id={`media-alt-${media.id}`}
                        name={`media_alt_${media.id}`}
                        className={styles.input}
                        defaultValue={media.alt}
                        maxLength={300}
                      />
                    </div>
                    <p className={styles.smallMuted}>{media.r2_key}</p>
                    <label className={styles.checkRow} htmlFor={`media-remove-${media.id}`}>
                      <input
                        id={`media-remove-${media.id}`}
                        type="checkbox"
                        name="remove_media"
                        value={media.id}
                      />
                      <span>Remove this image (also deletes it from media storage)</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Datasheet</legend>
          {product?.datasheet_key ? (
            <div className={styles.field}>
              <p className={styles.smallMuted}>Current: {product.datasheet_key}</p>
              <label className={styles.checkRow} htmlFor="remove-datasheet">
                <input id="remove-datasheet" type="checkbox" name="remove_datasheet" />
                <span>Remove the current datasheet (also deletes it from media storage)</span>
              </label>
            </div>
          ) : null}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="product-datasheet">
              Upload a datasheet (PDF)
            </label>
            <input
              id="product-datasheet"
              type="file"
              name="datasheet"
              className={styles.input}
              accept="application/pdf"
            />
            <p className={styles.helpText}>
              PDF only, up to 20 MB. Served from /media/datasheets/… and linked on the product page.
            </p>
          </div>
        </fieldset>

        <div className={styles.formActions}>
          <button type="submit" className="btn btnPrimary" disabled={pending}>
            {pending ? "Saving…" : hiddenProductId ? "Save changes" : "Create product"}
          </button>
          {!product && state.productId ? (
            <Link href={`/admin/products/${state.productId}`} className="btn">
              Open the saved product
            </Link>
          ) : null}
          <p className={styles.helpText}>
            Draft is the safe default for a new product. Switch to Active only when the full data
            standard is complete. Existing stock changes in Inventory, not on this form.
          </p>
        </div>
      </div>
    </form>
  );
}
