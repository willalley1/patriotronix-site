import { getEnv } from "./env";

/** D1 handle for the current request. */
export async function getDb(): Promise<D1Database> {
  return (await getEnv()).DB;
}

/** Typed `all()` helper: D1 returns `results` as `T[]` for the given row type. */
export async function allRows<T>(statement: D1PreparedStatement): Promise<T[]> {
  const { results } = await statement.all<T>();
  return results ?? [];
}

export async function firstRow<T>(statement: D1PreparedStatement): Promise<T | null> {
  return statement.first<T>();
}

/** Escape a value for a SQL LIKE pattern so user text cannot become a wildcard. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
}
