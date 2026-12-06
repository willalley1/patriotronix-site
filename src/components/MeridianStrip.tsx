import styles from "./MeridianStrip.module.css";

const stages = [
  "Universe",
  "Data quality",
  "Regime",
  "Strategy",
  "Confluence",
  "Risk",
  "OMS",
] as const;

/**
 * Structure only. Meridian's public feed is not published, so this strip shows the
 * pipeline's shape and no numbers at all (plan §6.1, §7.1).
 */
export function MeridianStrip() {
  return (
    <div className={styles.strip}>
      <div className={styles.top}>
        <span className={styles.label}>MERIDIAN / PIPELINE</span>
        <span className={`chip ${styles.chip}`}>PRE-LAUNCH</span>
      </div>

      <ol className={styles.chain}>
        {stages.map((stage, index) => (
          <li key={stage} className={styles.node}>
            <span className={styles.dot} aria-hidden="true" />
            <span className={styles.num}>{String(index + 1).padStart(2, "0")}</span>
            <span className={styles.name}>{stage}</span>
          </li>
        ))}
      </ol>

      <div className={styles.foot}>
        <p className={styles.note}>
          Structure only — the public feed is not published, so no figures are shown here.
        </p>
        <p className={styles.note}>Delayed live data only. Sizes hidden.</p>
      </div>
    </div>
  );
}
