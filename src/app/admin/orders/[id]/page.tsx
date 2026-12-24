import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import {
  createSupplierPoAction,
  fulfilOrderAction,
  sendSupplierPoAction,
} from "@/app/admin/actions";
import {
  approveFulfillmentAction,
  retryFulfillmentAction,
} from "@/app/admin/orders/fulfillment-actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { formatDateTime, shortId } from "@/components/admin/format";
import { allRows, getDb } from "@/lib/store/db";
import { formatCents } from "@/lib/store/money";
import { getOrderWithItems } from "@/lib/store/orders";
import type {
  OrderRow,
  OrderStatus,
  SupplierFulfillmentStatus,
} from "@/lib/store/types";
import { listOrderFulfillments } from "@/lib/suppliers/fulfill";

export const metadata: Metadata = { title: "Order" };

type SupplierPoRow = {
  id: string;
  status: string;
  created_at: number;
  sent_at: number | null;
  supplier_name: string;
  supplier_email: string;
};

function fulfillmentChipClass(status: SupplierFulfillmentStatus): string {
  switch (status) {
    case "shipped":
    case "delivered":
      return `${styles.chipFulfilled}`;
    case "submitted":
    case "in_production":
      return `${styles.chipPaid}`;
    case "awaiting_approval":
      return `${styles.chipPending}`;
    case "failed":
      return `${styles.chipBad}`;
    default:
      return `${styles.chipCancelled}`;
  }
}

function safeHttpUrl(url: string | null): string | null {
  if (!url) {
    return null;
  }
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

function statusChipClass(status: OrderStatus): string {
  switch (status) {
    case "paid":
      return `${styles.chipPaid}`;
    case "pending":
      return `${styles.chipPending}`;
    case "fulfilled":
      return `${styles.chipFulfilled}`;
    case "refunded":
      return `${styles.chipRefunded}`;
    default:
      return `${styles.chipCancelled}`;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function flattenValue(label: string, value: unknown, depth: number, out: { label: string; value: string }[]): void {
  if (depth > 3) {
    out.push({ label, value: JSON.stringify(value) });
    return;
  }
  if (value === null || value === undefined) {
    return;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    if (String(value).trim() !== "") {
      out.push({ label, value: String(value) });
    }
    return;
  }
  if (Array.isArray(value)) {
    const parts = value
      .map((item) =>
        typeof item === "string" || typeof item === "number" || typeof item === "boolean"
          ? String(item)
          : JSON.stringify(item),
      )
      .filter((part) => part !== "");
    if (parts.length > 0) {
      out.push({ label, value: parts.join(", ") });
    }
    return;
  }
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      flattenValue(label ? `${label}.${key}` : key, child, depth + 1, out);
    }
  }
}

function shippingEntries(json: string | null): { label: string; value: string }[] {
  if (!json) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(json);
    const entries: { label: string; value: string }[] = [];
    flattenValue("address", parsed, 0, entries);
    return entries.length > 0 ? entries : [{ label: "address", value: "(blank)" }];
  } catch {
    return [{ label: "address", value: json }];
  }
}

function totalsRows(order: OrderRow): { label: string; value: string }[] {
  const currency = order.currency.toUpperCase();
  return [
    { label: "Subtotal", value: formatCents(order.subtotal_cents, currency) },
    { label: "Discount", value: `−${formatCents(order.discount_cents, currency)}` },
    { label: "Shipping", value: formatCents(order.shipping_cents, currency) },
    { label: "Tax", value: formatCents(order.tax_cents, currency) },
    { label: "Total paid", value: formatCents(order.total_cents, currency) },
  ];
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const db = await getDb();
  const [result, purchaseOrders, fulfillments, supplierNames] = await Promise.all([
    getOrderWithItems(db, id),
    allRows<SupplierPoRow>(
      db
        .prepare(
          `SELECT po.id, po.status, po.created_at, po.sent_at,
                  s.name AS supplier_name, s.email AS supplier_email
           FROM purchase_orders po
           JOIN suppliers s ON s.id = po.supplier_id
           JOIN po_items pi ON pi.po_id = po.id
           JOIN order_items oi ON oi.id = pi.order_item_id
           WHERE oi.order_id = ?
           GROUP BY po.id
           ORDER BY po.created_at DESC`,
        )
        .bind(id),
    ),
    listOrderFulfillments(db, id),
    allRows<{ id: string; name: string }>(
      db.prepare("SELECT id, name FROM suppliers"),
    ),
  ]);

  if (!result) {
    notFound();
  }
  const supplierNameById = new Map(supplierNames.map((s) => [s.id, s.name]));
  const { order, items } = result;
  const addressEntries = shippingEntries(order.shipping_json);
  const canFulfil = order.status === "paid" || order.status === "fulfilled";
  const currency = order.currency.toUpperCase();

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / ORDERS / DETAIL</p>
          <h1 className={styles.pageTitle}>Order {shortId(order.id)}</h1>
          <p className={styles.pageLede}>
            Placed {formatDateTime(order.placed_at)} ·{" "}
            <span className={`chip ${statusChipClass(order.status)}`}>{order.status}</span>
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/orders" className="btn">
            All orders
          </Link>
        </div>
      </div>

      <p className={styles.noticePanel}>
        Refunds are done in the Stripe dashboard, not here. When Stripe reports a refund, the
        webhook returns the stock and marks this order refunded automatically — there is no
        refund button in the admin.
      </p>

      <div className={styles.splitGrid}>
        <section className={styles.sectionPanel} aria-labelledby="order-items-title">
          <h2 id="order-items-title" className={styles.sectionTitle}>
            Items
          </h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">SKU</th>
                  <th scope="col">Title</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Unit price</th>
                  <th scope="col">Cost</th>
                  <th scope="col">Line total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className={styles.mono}>{item.sku}</td>
                    <td>{item.title}</td>
                    <td>{item.qty}</td>
                    <td>{formatCents(item.unit_price_cents, currency)}</td>
                    <td className={styles.muted}>{formatCents(item.unit_cost_cents, currency)}</td>
                    <td>{formatCents(item.unit_price_cents * item.qty, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.definitionList}>
            {totalsRows(order).map((row) => (
              <div key={row.label} className={styles.definitionRow}>
                <span className={styles.definitionTerm}>{row.label}</span>
                <span className={styles.definitionValue}>{row.value}</span>
              </div>
            ))}
          </div>
        </section>

        <div className={styles.stackForm}>
          <section className={styles.sectionPanel} aria-labelledby="order-buyer-title">
            <h2 id="order-buyer-title" className={styles.sectionTitle}>
              Buyer &amp; delivery
            </h2>
            <div className={styles.definitionList}>
              <div className={styles.definitionRow}>
                <span className={styles.definitionTerm}>Email</span>
                <span className={styles.definitionValue}>{order.email}</span>
              </div>
              <div className={styles.definitionRow}>
                <span className={styles.definitionTerm}>Name</span>
                <span className={styles.definitionValue}>{order.name ?? "—"}</span>
              </div>
              {addressEntries.length > 0 ? (
                addressEntries.map((entry) => (
                  <div key={entry.label} className={styles.definitionRow}>
                    <span className={styles.definitionTerm}>{entry.label}</span>
                    <span className={styles.definitionValue}>{entry.value}</span>
                  </div>
                ))
              ) : (
                <div className={styles.definitionRow}>
                  <span className={styles.definitionTerm}>Address</span>
                  <span className={styles.definitionValue}>No shipping address recorded.</span>
                </div>
              )}
              <div className={styles.definitionRow}>
                <span className={styles.definitionTerm}>Fulfilled</span>
                <span className={styles.definitionValue}>{formatDateTime(order.fulfilled_at)}</span>
              </div>
              <div className={styles.definitionRow}>
                <span className={styles.definitionTerm}>Tracking</span>
                <span className={styles.definitionValue}>
                  {order.tracking_number
                    ? `${order.tracking_carrier ?? ""} ${order.tracking_number}`.trim()
                    : "—"}
                </span>
              </div>
              <div className={styles.definitionRow}>
                <span className={styles.definitionTerm}>Refunded</span>
                <span className={styles.definitionValue}>{formatDateTime(order.refunded_at)}</span>
              </div>
            </div>
            <p className={styles.smallMuted}>
              Stripe session <span className={styles.mono}>{order.stripe_session_id}</span>
              {order.stripe_payment_intent ? (
                <>
                  {" "}
                  · Payment intent <span className={styles.mono}>{order.stripe_payment_intent}</span>
                </>
              ) : null}
            </p>
          </section>

          <section className={styles.sectionPanel} aria-labelledby="fulfil-title">
            <h2 id="fulfil-title" className={styles.sectionTitle}>
              Fulfilment
            </h2>
            {canFulfil ? (
              <AdminForm action={fulfilOrderAction} className={styles.stackForm}>
                <input type="hidden" name="order_id" value={order.id} />
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="fulfil-carrier">
                    Carrier *
                  </label>
                  <input
                    id="fulfil-carrier"
                    name="carrier"
                    className={styles.input}
                    defaultValue={order.tracking_carrier ?? ""}
                    maxLength={80}
                    required
                    placeholder="e.g. USPS, UPS, FedEx"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="fulfil-tracking">
                    Tracking number *
                  </label>
                  <input
                    id="fulfil-tracking"
                    name="tracking"
                    className={`${styles.input} ${styles.inputMono}`}
                    defaultValue={order.tracking_number ?? ""}
                    maxLength={120}
                    required
                  />
                </div>
                <div className={styles.formActions}>
                  <button type="submit" className="btn btnPrimary">
                    {order.status === "fulfilled" ? "Update tracking" : "Mark fulfilled"}
                  </button>
                </div>
              </AdminForm>
            ) : (
              <p className={styles.sectionText}>
                This order is {order.status}, so it cannot be marked fulfilled from here.
              </p>
            )}
          </section>

          <section className={styles.sectionPanel} aria-labelledby="supplier-fulfillments-title">
            <h2 id="supplier-fulfillments-title" className={styles.sectionTitle}>
              Supplier fulfillments
            </h2>
            {fulfillments.length > 0 ? (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Supplier / Adapter</th>
                      <th scope="col">Status</th>
                      <th scope="col">External Order</th>
                      <th scope="col">Tracking</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fulfillments.map((row) => {
                      const supplierLabel = row.supplier_id
                        ? supplierNameById.get(row.supplier_id) ?? shortId(row.supplier_id)
                        : row.adapter_kind === "digital-r2"
                          ? "Digital (R2)"
                          : "Self-stocked";
                      const trackingHref = safeHttpUrl(row.tracking_url);
                      const trackingText = [row.tracking_carrier, row.tracking_number]
                        .filter(Boolean)
                        .join(" ");

                      return (
                        <tr key={row.id}>
                          <td>
                            {supplierLabel}
                            <br />
                            <span className={styles.mono}>{row.adapter_kind}</span>
                          </td>
                          <td>
                            <span className={`chip ${fulfillmentChipClass(row.status)}`}>
                              {row.status}
                            </span>
                            {row.error_message ? (
                              <p className={styles.errorText}>{row.error_message}</p>
                            ) : null}
                          </td>
                          <td className={styles.mono}>{row.external_order_id || "—"}</td>
                          <td className={styles.mono}>
                            {trackingHref ? (
                              <a href={trackingHref} target="_blank" rel="noreferrer">
                                {trackingText || "Track"}
                              </a>
                            ) : (
                              trackingText || "—"
                            )}
                          </td>
                          <td>
                            {row.status === "awaiting_approval" ? (
                              <AdminForm
                                action={approveFulfillmentAction}
                                className={styles.inlineForm}
                              >
                                <input type="hidden" name="fulfillment_id" value={row.id} />
                                <button type="submit" className={`btn btnPrimary ${styles.btnSm}`}>
                                  Approve &amp; Submit
                                </button>
                              </AdminForm>
                            ) : row.status === "failed" ? (
                              <AdminForm
                                action={retryFulfillmentAction}
                                className={styles.inlineForm}
                              >
                                <input type="hidden" name="fulfillment_id" value={row.id} />
                                <button type="submit" className={`btn ${styles.btnSm}`}>
                                  Retry
                                </button>
                              </AdminForm>
                            ) : (
                              <span className={styles.muted}>—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className={styles.smallMuted}>
                No supplier fulfillment splits recorded for this order yet.
              </p>
            )}
          </section>

          <section className={styles.sectionPanel} aria-labelledby="supplier-po-title">
            <h2 id="supplier-po-title" className={styles.sectionTitle}>
              Supplier purchase orders
            </h2>
            <p className={styles.sectionText}>
              For items a supplier fulfils, create one purchase order per supplier, then email it
              to them. Items already on a purchase order are skipped.
            </p>

            {canFulfil ? (
              <AdminForm action={createSupplierPoAction} className={styles.inlineForm}>
                <input type="hidden" name="order_id" value={order.id} />
                <button type="submit" className="btn">
                  Create supplier POs
                </button>
              </AdminForm>
            ) : (
              <p className={styles.smallMuted}>
                Purchase orders can only be created for paid or fulfilled orders.
              </p>
            )}

            {purchaseOrders.length > 0 ? (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">PO</th>
                      <th scope="col">Supplier</th>
                      <th scope="col">Status</th>
                      <th scope="col">Created</th>
                      <th scope="col">Sent</th>
                      <th scope="col">Email</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseOrders.map((po) => (
                      <tr key={po.id}>
                        <td className={styles.mono} title={po.id}>
                          {shortId(po.id)}
                        </td>
                        <td>
                          {po.supplier_name}
                          <br />
                          <span className={styles.mono}>{po.supplier_email || "no email"}</span>
                        </td>
                        <td>
                          <span
                            className={`chip ${po.status === "sent" || po.status === "received" ? styles.chipOk : styles.chipPending}`}
                          >
                            {po.status}
                          </span>
                        </td>
                        <td className={styles.muted}>{formatDateTime(po.created_at)}</td>
                        <td className={styles.muted}>{formatDateTime(po.sent_at)}</td>
                        <td>
                          <AdminForm action={sendSupplierPoAction} className={styles.inlineForm}>
                            <input type="hidden" name="po_id" value={po.id} />
                            <button type="submit" className={`btn ${styles.btnSm}`}>
                              {po.status === "sent" ? "Resend email" : "Email PO"}
                            </button>
                          </AdminForm>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className={styles.smallMuted}>
                No purchase orders for this order yet. Self-fulfilled items do not need one.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
