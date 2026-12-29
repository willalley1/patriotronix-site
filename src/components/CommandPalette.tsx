"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { mainSiteUrl } from "@/lib/site";
import { formatCents } from "@/lib/store/money";

import styles from "./Header.module.css";

type PageResult = { title: string; href: string; keywords: string };
type ProductResult = {
  id: string;
  title: string;
  handle: string;
  brand: string;
  price_cents: number | null;
  stock_total: number;
};
type CollectionResult = {
  id: string;
  title: string;
  handle: string;
  product_count: number;
};

const PAGES: PageResult[] = [
  { title: "Home", href: "/", keywords: "patriotronix systems silicon software" },
  { title: "Meridian", href: "/meridian", keywords: "trading pipeline public records pre-launch" },
  { title: "Store", href: "/store", keywords: "shop electronics parts shelf" },
  { title: "Search the store", href: "/store/search", keywords: "products find search" },
  { title: "Cart", href: "/store/cart", keywords: "basket checkout bag" },
  { title: "Software", href: "/software", keywords: "services engineering firmware" },
  { title: "About", href: "/about", keywords: "company contact" },
  { title: "Contact", href: "/contact", keywords: "email enquiry message" },
  { title: "Legal and policies", href: "/legal", keywords: "privacy terms accessibility claims" },
  { title: "Waitlist", href: "/#waitlist", keywords: "updates meridian signup" },
];

export default function CommandPalette() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ProductResult[]>([]);
  const [collections, setCollections] = useState<CollectionResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
        return;
      }
      if (event.key === "Escape" && open) {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => inputRef.current?.focus(), 0);

    const onTab = (event: KeyboardEvent): void => {
      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'input, a[href], button:not([disabled])',
        ),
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
    panelRef.current?.addEventListener("keydown", onTab);
    const panel = panelRef.current;
    return () => {
      document.body.style.overflow = previousOverflow;
      panel?.removeEventListener("keydown", onTab);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, {
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : { products: [], collections: [] }))
        .then((data) => {
          if (!active) {
            return;
          }
          const parsed = data as {
            products?: ProductResult[];
            collections?: CollectionResult[];
          };
          setProducts(Array.isArray(parsed.products) ? parsed.products : []);
          setCollections(Array.isArray(parsed.collections) ? parsed.collections : []);
        })
        .catch(() => {
          if (active) {
            setProducts([]);
            setCollections([]);
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });
    }, query.trim() === "" ? 0 : 160);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const pageMatches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return PAGES;
    }
    return PAGES.filter((page) =>
      `${page.title} ${page.keywords} ${page.href}`.toLowerCase().includes(needle),
    );
  }, [query]);

  const hasResults = pageMatches.length > 0 || collections.length > 0 || products.length > 0;
  const trimmed = query.trim();

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter" && panelRef.current) {
      const firstLink = panelRef.current.querySelector<HTMLAnchorElement>("a[data-palette-item]");
      if (firstLink) {
        event.preventDefault();
        firstLink.focus();
        firstLink.click();
      }
    }
    if (event.key === "ArrowDown" && panelRef.current) {
      const links = Array.from(
        panelRef.current.querySelectorAll<HTMLAnchorElement>("a[data-palette-item]"),
      );
      if (links.length > 0) {
        event.preventDefault();
        links[0]?.focus();
      }
    }
  };

  const onListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    const links = Array.from(
      panelRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-palette-item]") ?? [],
    );
    const currentIndex = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (links.length === 0) {
      return;
    }
    event.preventDefault();
    if (event.key === "ArrowDown") {
      if (currentIndex < 0) {
        links[0]?.focus();
      } else if (currentIndex === links.length - 1) {
        inputRef.current?.focus();
      } else {
        links[currentIndex + 1]?.focus();
      }
    } else if (currentIndex <= 0) {
      inputRef.current?.focus();
    } else {
      links[currentIndex - 1]?.focus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.searchTrigger}
        aria-label="Open search"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">⌕</span>
        <span className={styles.searchTriggerText}>Search</span>
        <kbd className={styles.kbd} aria-hidden="true">
          ⌘K
        </kbd>
      </button>

      {open ? (
        <div
          className={styles.paletteBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              close();
            }
          }}
        >
          <div
            ref={panelRef}
            className={styles.palette}
            role="dialog"
            aria-modal="true"
            aria-labelledby="command-palette-title"
          >
            <h2 id="command-palette-title" className={styles.srOnly}>
              Search Patriotronix
            </h2>
            <div className={styles.paletteHead}>
              <label className={styles.srOnly} htmlFor="command-palette-input">
                Search pages, collections and products
              </label>
              <input
                ref={inputRef}
                id="command-palette-input"
                className={styles.paletteInput}
                type="search"
                role="combobox"
                aria-expanded="true"
                aria-controls="command-palette-results"
                aria-autocomplete="list"
                placeholder="Search pages, collections and products…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onInputKeyDown}
                autoComplete="off"
              />
              <button type="button" className={styles.paletteClose} onClick={close}>
                Close
              </button>
            </div>

            <div
              id="command-palette-results"
              className={styles.paletteResults}
              role="listbox"
              aria-label="Search results"
              onKeyDown={onListKeyDown}
            >
              {pageMatches.length > 0 ? (
                <section aria-labelledby="palette-pages">
                  <h3 id="palette-pages" className={styles.paletteGroup}>
                    Pages
                  </h3>
                  <ul>
                    {pageMatches.map((page) => (
                      <li key={page.href}>
                        <Link
                          href={mainSiteUrl(page.href)}
                          className={styles.paletteItem}
                          data-palette-item
                          onClick={close}
                        >
                          <span>{page.title}</span>
                          <span className={styles.paletteMeta}>{page.href}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {collections.length > 0 ? (
                <section aria-labelledby="palette-collections">
                  <h3 id="palette-collections" className={styles.paletteGroup}>
                    Collections
                  </h3>
                  <ul>
                    {collections.map((collection) => (
                      <li key={collection.id}>
                        <Link
                          href={`/store/collections/${collection.handle}`}
                          className={styles.paletteItem}
                          data-palette-item
                          onClick={close}
                        >
                          <span>{collection.title}</span>
                          <span className={styles.paletteMeta}>
                            {collection.product_count}{" "}
                            {collection.product_count === 1 ? "product" : "products"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {products.length > 0 ? (
                <section aria-labelledby="palette-products">
                  <h3 id="palette-products" className={styles.paletteGroup}>
                    Products
                  </h3>
                  <ul>
                    {products.map((product) => (
                      <li key={product.id}>
                        <Link
                          href={`/store/products/${product.handle}`}
                          className={styles.paletteItem}
                          data-palette-item
                          onClick={close}
                        >
                          <span>
                            {product.title}
                            {product.brand ? (
                              <span className={styles.paletteMeta}> · {product.brand}</span>
                            ) : null}
                          </span>
                          <span className={styles.paletteMeta}>
                            {product.price_cents !== null
                              ? formatCents(product.price_cents)
                              : "No price"}{" "}
                            · {product.stock_total > 0 ? "In stock" : "Sold out"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {!hasResults ? (
                <p className={styles.paletteEmpty} role="status">
                  {loading
                    ? "Searching…"
                    : trimmed.length === 1
                      ? "Type one more character to search products."
                      : `No matches for “${trimmed}”. Try a page name, collection or product.`}
                </p>
              ) : loading ? (
                <p className={styles.paletteEmpty} role="status">
                  Searching…
                </p>
              ) : null}
            </div>

            <p className={styles.paletteFoot}>
              Enter opens the first result · Arrow keys move · Esc closes
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
