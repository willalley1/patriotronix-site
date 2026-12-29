"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { mainSiteUrl, nav } from "@/lib/site";

import CommandPalette from "./CommandPalette";
import { Mark } from "./Mark";
import styles from "./Header.module.css";

export function Header({ waitlistEnabled = false }: { waitlistEnabled?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
        menuRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      );
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <header className={`${styles.header} noPrint`}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.brand} aria-label="Patriotronix — home">
          <Mark className={styles.mark} />
          <span className={styles.word}>PATRIOTRONIX</span>
        </Link>

        <nav className={styles.nav} aria-label="Primary">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={mainSiteUrl(item.href)}
              className={styles.navLink}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className={styles.actions}>
          <Link href="/store/cart" className={styles.cartLink}>
            Cart
          </Link>
          <CommandPalette />
          <Link href={mainSiteUrl("/#waitlist")} className={`btn ${styles.cta}`}>
            {waitlistEnabled ? "Join the waitlist" : "Waitlist status"}
          </Link>
          <button
            ref={menuRef}
            type="button"
            className={styles.menuButton}
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span>{open ? "Close" : "Menu"}</span>
            <span className={styles.bars} data-open={open ? "true" : undefined} aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="site-menu"
          ref={panelRef}
          className={styles.panel}
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
        >
          <div className={`container ${styles.panelInner}`}>
            <div className={styles.panelTop}>
              <span className="eyebrow">PATRIOTRONIX / INDEX</span>
              <button
                ref={closeRef}
                type="button"
                className={styles.closeButton}
                onClick={() => {
                  setOpen(false);
                  menuRef.current?.focus();
                }}
              >
                Close
              </button>
            </div>

            <nav className={styles.panelNav} aria-label="Mobile">
              {nav.map((item, index) => (
                <Link
                  key={item.href}
                  href={mainSiteUrl(item.href)}
                  className={styles.panelLink}
                  onClick={() => setOpen(false)}
                >
                  <span className={styles.panelIndex}>{String(index + 1).padStart(2, "0")}</span>
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className={styles.panelFoot}>
              <Link
                href={mainSiteUrl("/#waitlist")}
                className="btn btnPrimary"
                onClick={() => setOpen(false)}
              >
                {waitlistEnabled ? "Join the waitlist" : "Waitlist status"}
              </Link>
              <Link href="/store/cart" className="btn" onClick={() => setOpen(false)}>
                View cart
              </Link>
              <p className={styles.panelNote}>
                Meridian is pre-launch. Store listings show live stock counts.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
