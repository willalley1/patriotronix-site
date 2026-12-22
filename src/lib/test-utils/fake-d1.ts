import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

type SqlValue = string | number | bigint | null | Uint8Array;

function normalizeParam(value: unknown): SqlValue {
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (value === undefined) {
    return null;
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint" ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  return String(value);
}

function normalizeParams(params: unknown[]): SqlValue[] {
  return params.map(normalizeParam);
}

class FakeD1Statement {
  private readonly db: FakeD1;
  private readonly sql: string;
  private readonly params: unknown[];

  constructor(db: FakeD1, sql: string, params: unknown[]) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }

  bind(...params: unknown[]): FakeD1Statement {
    return new FakeD1Statement(this.db, this.sql, params);
  }

  async all<T>(): Promise<{ results: T[]; success: true; meta: Record<string, unknown> }> {
    const rows = this.db.sqlite
      .prepare(this.sql)
      .all(...normalizeParams(this.params)) as T[];
    return { results: rows, success: true, meta: {} };
  }

  async first<T>(column?: string): Promise<T | null> {
    const row = this.db.sqlite
      .prepare(this.sql)
      .get(...normalizeParams(this.params)) as Record<string, unknown> | undefined;
    if (!row) {
      return null;
    }
    if (column) {
      return (row[column] ?? null) as T | null;
    }
    return row as T;
  }

  async run(): Promise<{ success: true; meta: { changes: number; last_row_id: number } }> {
    const result = this.db.sqlite
      .prepare(this.sql)
      .run(...normalizeParams(this.params));
    return {
      success: true,
      meta: {
        changes: Number(result.changes ?? 0),
        last_row_id: Number(result.lastInsertRowid ?? 0),
      },
    };
  }
}

export class FakeD1 {
  sqlite: DatabaseSync;

  constructor() {
    this.sqlite = new DatabaseSync(":memory:");
    this.sqlite.exec("PRAGMA foreign_keys = ON");
  }

  prepare(sql: string): FakeD1Statement {
    return new FakeD1Statement(this, sql, []);
  }

  async batch(
    statements: FakeD1Statement[],
  ): Promise<Array<{ success: true; meta: { changes: number; last_row_id: number } }>> {
    this.sqlite.exec("BEGIN");
    try {
      const results = [];
      for (const statement of statements) {
        results.push(await statement.run());
      }
      this.sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }

  exec(sql: string): void {
    this.sqlite.exec(sql);
  }

  close(): void {
    this.sqlite.close();
  }
}

export function applyMigrations(db: FakeD1): void {
  const directory = join(process.cwd(), "migrations");
  const files = readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const file of files) {
    db.exec(readFileSync(join(directory, file), "utf8"));
  }
}

/** Fresh database with all migrations applied and the seed rows from 0001. */
export function createTestD1(): { db: D1Database; raw: FakeD1; close: () => void } {
  const raw = new FakeD1();
  applyMigrations(raw);
  return {
    db: raw as unknown as D1Database,
    raw,
    close: () => raw.close(),
  };
}
