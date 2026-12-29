import Link from "next/link";

import styles from "@/components/store/store.module.css";
import { mainSiteUrl } from "@/lib/site";
import p from "@/styles/pages.module.css";

export default function NotFound() {
  return (
    <div className={p.hero}>
      <div className={`container ${p.heroGrid}`}>
        <div>
          <p className={p.kicker}>404 / TRACE NOT FOUND</p>
          <h1 className={p.h1}>That route is not on the board.</h1>
          <p className={p.lede}>
            The page you asked for does not exist, or it has not been built yet. Search the store
            or jump to one of the three arms.
          </p>

          <form
            className={styles.searchForm}
            action="/store/search"
            method="get"
            role="search"
            aria-label="Search the store"
            style={{ marginTop: 24 }}
          >
            <div className={`${styles.field} ${styles.searchField}`}>
              <label className={styles.label} htmlFor="not-found-search">
                Search products
              </label>
              <input
                className={styles.input}
                id="not-found-search"
                name="q"
                type="search"
                placeholder="Product, brand or part"
                required
              />
            </div>
            <button className="btn btnPrimary" type="submit">
              Search
            </button>
          </form>

          <div className={p.ctas}>
            <Link href="/" className="btn btnPrimary">
              Back to the homepage
            </Link>
            <Link href="/meridian" className="btn">
              Meridian
            </Link>
            <Link href={mainSiteUrl("/software")} className="btn">
              Software
            </Link>
          </div>
        </div>

        <aside className={p.aside} aria-label="Routes">
          <span className={p.asideTitle}>INDEX / ROUTES</span>
          <div className={p.facts}>
            <div className={p.fact}>
              <span className={p.factLabel}>Systems</span>
              <Link className={p.factValue} href="/meridian">
                /meridian
              </Link>
            </div>
            <div className={p.fact}>
              <span className={p.factLabel}>Parts</span>
              <Link className={p.factValue} href="/store">
                /store
              </Link>
            </div>
            <div className={p.fact}>
              <span className={p.factLabel}>Services</span>
              <Link className={p.factValue} href={mainSiteUrl("/software")}>
                /software
              </Link>
            </div>
            <div className={p.fact}>
              <span className={p.factLabel}>Contact</span>
              <Link className={p.factValue} href="/contact">
                /contact
              </Link>
            </div>
          </div>
          <p className={p.asideNote}>Error 404. No trace was recorded for this path.</p>
        </aside>
      </div>
    </div>
  );
}
