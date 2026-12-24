import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import styles from "@/components/admin/admin.module.css";
import { formatDateTime, shortId } from "@/components/admin/format";
import { getDb } from "@/lib/store/db";
import { formatCents } from "@/lib/store/money";
import { listOrders } from "@/lib/store/orders";
import type { OrderStatus } from "@/lib/store/types";

export const metadata: Metadata = { title: "Orders" };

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

export default async function AdminOrdersPage() {
  await connection();
  const db = await getDb();
  const orders = await listOrders(db, 100);

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / ORDERS</p>
          <h1 className={styles.pageTitle}>Orders</h1>
          <p className={styles.pageLede}>
            Newest first. Paid orders are ready to fulfil — add carrier and tracking on the order
            page once the parcel is picked.
          </p>
        </div>
      </div>

      <p className={styles.noticePanel}>
        Refunds are done in the Stripe dashboard, not here. When Stripe reports a refund, the
        webhook returns the stock and marks the order refunded automatically.
      </p>

      {orders.length > 0 ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Placed</th>
                <th scope="col">Buyer</th>
                <th scope="col">Status</th>
                <th scope="col">Total</th>
                <th scope="col">Tracking</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link href={`/admin/orders/${order.id}`} title={order.id}>
                      {shortId(order.id)}
                    </Link>
                  </td>
                  <td className={styles.muted}>{formatDateTime(order.placed_at)}</td>
                  <td>
                    {order.name ? `${order.name} · ` : ""}
                    <span className={styles.mono}>{order.email}</span>
                  </td>
                  <td>
                    <span className={`chip ${statusChipClass(order.status)}`}>{order.status}</span>
                  </td>
                  <td>{formatCents(order.total_cents, order.currency.toUpperCase())}</td>
                  <td className={styles.mono}>
                    {order.tracking_number
                      ? `${order.tracking_carrier ?? ""} ${order.tracking_number}`.trim()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.emptyState}>
          <p>
            No orders yet. Paid orders appear here as soon as the Stripe webhook records them.
          </p>
        </div>
      )}
    </div>
  );
}
