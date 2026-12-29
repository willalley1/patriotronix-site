import Link from "next/link";

import { legalLinks, mainSiteUrl, nav, site } from "@/lib/site";

import { Mark } from "./Mark";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={`${styles.footer} noPrint`}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brandCol}>
          <Link href="/" className={styles.brand} aria-label="Patriotronix — home">
            <Mark className={styles.mark} />
            <span>PATRIOTRONIX</span>
          </Link>
          <p className={styles.positioning}>{site.positioning}</p>
          <a className={styles.mail} href={`mailto:${site.mailboxes.contact}`}>
            {site.mailboxes.contact}
          </a>
        </div>

        <nav className={styles.col} aria-labelledby="footer-site">
          <h2 id="footer-site" className={styles.head}>
            Site
          </h2>
          <ul className={styles.list}>
            {nav.map((item) => (
              <li key={item.href}>
                <Link href={mainSiteUrl(item.href)}>{item.label}</Link>
              </li>
            ))}
            <li>
              <Link href="/mission">Mission</Link>
            </li>
            <li>
              <Link href="/contact">Contact</Link>
            </li>
            <li>
              <Link href={mainSiteUrl("/#waitlist")}>Waitlist</Link>
            </li>
          </ul>
        </nav>

        <nav className={styles.col} aria-labelledby="footer-legal">
          <h2 id="footer-legal" className={styles.head}>
            Legal
          </h2>
          <ul className={styles.list}>
            {legalLinks.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
            <li>
              <Link href="/legal/privacy#ccpa">Do not sell or share my data</Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className={`container ${styles.bottom}`}>
        <span>PATRIOTRONIX · UNITED STATES</span>
        <span>© 2026 Patriotronix</span>
      </div>
    </footer>
  );
}
