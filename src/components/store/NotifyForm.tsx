import { notifyAction } from "@/app/store/actions";

import TurnstileWidget from "./TurnstileWidget";
import styles from "./store.module.css";

type NotifyFormProps = {
  variantId: string;
  handle: string;
  productTitle?: string;
  variantTitle?: string;
};

function safeSuffix(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "-");
}

export function NotifyForm({ variantId, handle, productTitle, variantTitle }: NotifyFormProps) {
  const suffix = safeSuffix(variantId);
  const emailId = `notify-email-${suffix}`;
  const honeypotId = `notify-website-${suffix}`;
  const noteId = `notify-note-${suffix}`;
  const itemName = [productTitle, variantTitle && variantTitle !== "Default" ? variantTitle : undefined]
    .filter(Boolean)
    .join(" ");
  const label = itemName ? `Email for a ${itemName} restock alert` : "Email address";

  return (
    <form action={notifyAction} className={styles.stackForm}>
      <input type="hidden" name="variant_id" value={variantId} />
      <input type="hidden" name="handle" value={handle} />

      <div className={styles.honeypot} aria-hidden="true">
        <label htmlFor={honeypotId}>Leave this field empty</label>
        <input
          id={honeypotId}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor={emailId}>
          {label}
        </label>
        <input
          className={styles.input}
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-describedby={noteId}
        />
      </div>

      <p className={styles.note} id={noteId}>
        Only used to email about this variant when it is back in stock. One email per restock.
        Protected by Cloudflare Turnstile when enabled.
      </p>

      <TurnstileWidget siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} />

      <button
        className="btn"
        type="submit"
        aria-label={itemName ? `Notify me about ${itemName}` : undefined}
      >
        Notify me
      </button>
    </form>
  );
}
