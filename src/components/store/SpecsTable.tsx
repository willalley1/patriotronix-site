import type { SpecEntry } from "@/lib/store/catalog";

import styles from "./store.module.css";

type SpecsTableProps = {
  specs: SpecEntry[];
};

export function SpecsTable({ specs }: SpecsTableProps) {
  if (specs.length === 0) {
    return null;
  }

  return (
    <table className={styles.specsTable}>
      <caption>Specifications</caption>
      <tbody>
        {specs.map((entry) => (
          <tr key={entry.name}>
            <th scope="row">{entry.name}</th>
            <td>{entry.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
