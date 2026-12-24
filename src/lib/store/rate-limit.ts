/** Fixed-window rate limit backed by D1. One row per bucket. */
export async function consumeRateLimit(
  db: D1Database,
  bucket: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<boolean> {
  if (!bucket || limit <= 0 || windowMs <= 0) {
    return false;
  }
  const row = await db
    .prepare("SELECT window_start, count FROM rate_limits WHERE bucket = ?")
    .bind(bucket)
    .first<{ window_start: number; count: number }>();

  if (!row || now - row.window_start >= windowMs) {
    await db
      .prepare(
        `INSERT INTO rate_limits (bucket, window_start, count) VALUES (?, ?, 1)
         ON CONFLICT(bucket) DO UPDATE SET window_start = excluded.window_start, count = 1`,
      )
      .bind(bucket, now)
      .run();
    return true;
  }

  if (row.count >= limit) {
    return false;
  }

  const updated = await db
    .prepare(
      "UPDATE rate_limits SET count = count + 1 WHERE bucket = ? AND window_start = ? AND count < ?",
    )
    .bind(bucket, row.window_start, limit)
    .run();
  return ((updated.meta.changes as number | undefined) ?? 0) > 0;
}

/** A daily changing hash so no raw IP address is stored in D1. */
export async function rateBucketForIp(
  prefix: string,
  ip: string,
  now = Date.now(),
): Promise<string> {
  const day = new Date(now).toISOString().slice(0, 10);
  const bytes = new TextEncoder().encode(`${ip.trim()}|${day}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${prefix}:${hex}`;
}
