import Link from "next/link";

import styles from "./WaitlistCapture.module.css";

/**
 * The form is deliberately absent until Meridian's edge Worker route, CORS for the
 * two site origins and the confirmation email are live (plan §7.4). A form that
 * cannot complete is worse than an honest closed state.
 */
export function WaitlistCapture() {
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
          <Link href="/legal#privacy">privacy notice</Link>.
        </p>
      </div>

      <div className={styles.state} role="status">
        <span className={`chip ${styles.chip}`}>WAITLIST OPENS SOON</span>
        <p className={styles.title}>Nothing is being collected yet.</p>
        <p className={styles.text}>
          Meridian&apos;s signup route, cross-origin access and confirmation email are still being
          connected. When they are live this panel becomes one field, a consent box and a send
          button — not before.
        </p>
        <Link href="/contact" className={styles.link}>
          Ask about Meridian →
        </Link>
      </div>
    </div>
  );
}
