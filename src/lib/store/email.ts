import { isPlaceholder, type StoreEnv } from "./env";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export function emailConfigured(env: StoreEnv, fromEmail: string): boolean {
  return Boolean(env.RESEND_API_KEY && !isPlaceholder(env.RESEND_API_KEY) && fromEmail.trim());
}

/**
 * Send one transactional email through Resend's HTTP API.
 * Failures are returned, never thrown: an order must not be lost because
 * a notification could not be delivered.
 */
export async function sendEmail(
  env: StoreEnv,
  fromEmail: string,
  message: EmailMessage,
): Promise<{ sent: boolean; error?: string }> {
  if (!emailConfigured(env, fromEmail)) {
    return { sent: false, error: "Email is not configured (RESEND_API_KEY / from address)." };
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY as string}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        reply_to: "orders@patriotronix.com",
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });
    if (!response.ok) {
      return { sent: false, error: `Resend rejected the message (${response.status}).` };
    }
    return { sent: true };
  } catch {
    return { sent: false, error: "Resend could not be reached." };
  }
}

export function orderConfirmationText(input: {
  orderId: string;
  lines: { title: string; qty: number; unitPrice: string }[];
  subtotal: string;
  shipping: string;
  tax: string;
  total: string;
  digitalDownloads?: { url: string; maxDownloads: number; expiresAtIso: string }[];
}): string {
  const items = input.lines
    .map((line) => `  ${line.qty} x ${line.title} @ ${line.unitPrice}`)
    .join("\n");
  const downloadSection =
    input.digitalDownloads && input.digitalDownloads.length > 0
      ? [
          "",
          "Digital downloads:",
          ...input.digitalDownloads.map(
            (dl) =>
              `  ${dl.url} (up to ${dl.maxDownloads} downloads, expires ${dl.expiresAtIso})`,
          ),
        ]
      : [];
  return [
    "Thanks for the order.",
    "",
    `Order ${input.orderId}`,
    "",
    items,
    ...downloadSection,
    "",
    `Subtotal: ${input.subtotal}`,
    `Shipping: ${input.shipping}`,
    `Tax: ${input.tax}`,
    `Total: ${input.total}`,
    "",
    "Reply to this address if anything looks wrong.",
  ].join("\n");
}

export function shippingNotificationText(input: {
  orderId: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
}): string {
  const lines = [`Your order ${input.orderId} has shipped.`];
  if (input.carrier) {
    lines.push("", `Carrier: ${input.carrier}`);
  }
  if (input.trackingNumber) {
    lines.push(`Tracking number: ${input.trackingNumber}`);
  }
  if (input.trackingUrl) {
    lines.push(`Track package: ${input.trackingUrl}`);
  }
  lines.push("", "Reply to this address if you have any questions about your shipment.");
  return lines.join("\n");
}
