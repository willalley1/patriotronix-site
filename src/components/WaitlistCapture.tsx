import Link from "next/link";

import WaitlistForm from "./WaitlistForm";
import styles from "./WaitlistCapture.module.css";
import { isWaitlistEnabled } from "@/lib/meridian-forms";
import { meridianApiOrigin } from "@/lib/meridian";

/**
 * The form stays absent until Meridian's edge Worker route, CORS for the two
 * site origins, confirmation email and Turnstile sitekey are live (plan §7.4).
 * Enable only with NEXT_PUBLIC_WAITLIST_ENABLED=on.
 */
export function WaitlistCapture() {
  const enabled = isWaitlistEnabled();
  const apiOrigin = meridianApiOrigin();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  return (
    <div className={styles.wrap}>
      <div className={styles.copy}>
        <p className={styles.kicker}>WHAT YOU WILL RECEIVE</p>
        <ul className={styles.list}>
          <li>A single launch notice when Meridian opens.</li>
          <li>Occasional build notes from the bench.</li>
          <li>No performance marketing, no third-party sharing.</li>
        </ul>
        <p className={styles.fine}>
          Double opt-in. Unsubscribe in one click. Read the{" "}
          <Link href="/legal/privacy">privacy notice</Link>.
        </p>
      </div>

      {enabled ? (
        <WaitlistForm apiOrigin={apiOrigin} siteKey={siteKey} />
      ) : (
        <div className={styles.state} role="status">
          <span className={`chip ${styles.chip}`}>WAITLIST OPENS SOON</span>
          <p className={styles.title}>Nothing is being collected yet.</p>
          <p className={styles.text}>
            Meridian&apos;s signup route, cross-origin access and confirmation email are still
            being connected. When they are live this panel becomes one field, a consent box and a
            send button — not before.
          </p>
          <Link href="/meridian" className={styles.link}>
            What Meridian is →
          </Link>
        </div>
      )}
    </div>
  );
}
