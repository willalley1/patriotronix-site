import type { ReactNode } from "react";

import styles from "./Section.module.css";

type SectionProps = {
  id?: string;
  index: string;
  name: string;
  title: string;
  lede?: string;
  children: ReactNode;
};

/** Section rule with a small pad label (plan §4.5) instead of a generic hairline. */
export function Section({ id, index, name, title, lede, children }: SectionProps) {
  const headingId = `sec-${index}-title`;

  return (
    <section id={id} className={styles.section} aria-labelledby={headingId}>
      <div className="container">
        <div className={styles.rule}>
          <span className={styles.pad} aria-hidden="true" />
          <span className={styles.tag}>
            SEC.{index} / {name}
          </span>
          <span className={styles.line} aria-hidden="true" />
        </div>

        <div className={styles.head}>
          <h2 id={headingId} className={styles.title}>
            {title}
          </h2>
          {lede ? <p className={styles.lede}>{lede}</p> : null}
        </div>

        {children}
      </div>
    </section>
  );
}
