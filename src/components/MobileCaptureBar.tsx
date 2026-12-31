"use client";

import Link from "next/link";
import { useState } from "react";

import { mainSiteUrl } from "@/lib/site";

import styles from "./MobileCaptureBar.module.css";

export default function MobileCaptureBar({ enabled }: { enabled: boolean }) {
  const [dismissed, setDismissed] = useState(false);

  if (!enabled || dismissed) {
    return null;
  }

  return (
    <>
      <div className={styles.bar} role="region" aria-label="Meridian waitlist">
        <span className={styles.text}>Be first when Meridian opens.</span>
        <Link href={mainSiteUrl("/#waitlist")} className={styles.cta}>
          Join the waitlist
        </Link>
        <button
          type="button"
          className={styles.close}
          aria-label="Dismiss waitlist bar"
          onClick={() => setDismissed(true)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className={styles.spacer} aria-hidden="true" />
    </>
  );
}
