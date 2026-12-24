const DEFAULTS: Record<string, string> = {
  checkout_enabled: "0",
  owner_email: "",
  from_email: "",
  store_notice: "",
  tax_code: "",
};

export type StoreSettings = {
  checkout_enabled: boolean;
  owner_email: string;
  from_email: string;
  store_notice: string;
  tax_code: string;
};

export async function readSettings(db: D1Database): Promise<StoreSettings> {
  const { results } = await db.prepare("SELECT key, value FROM settings").all<{
    key: string;
    value: string;
  }>();
  const values: Record<string, string> = { ...DEFAULTS };
  for (const row of results ?? []) {
    values[row.key] = row.value;
  }
  return {
    checkout_enabled: values.checkout_enabled === "1",
    owner_email: values.owner_email ?? "",
    from_email: values.from_email ?? "",
    store_notice: values.store_notice ?? "",
    tax_code: values.tax_code ?? "",
  };
}

export async function writeSettings(
  db: D1Database,
  entries: Record<string, string>,
): Promise<void> {
  const statements = Object.entries(entries).map(([key, value]) =>
    db
      .prepare(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      )
      .bind(key, value),
  );
  if (statements.length > 0) {
    await db.batch(statements);
  }
}
