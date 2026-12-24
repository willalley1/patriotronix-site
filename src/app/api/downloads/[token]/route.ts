import { firstRow } from "@/lib/store/db";
import { getEnv, isPlaceholder } from "@/lib/store/env";
import type { DigitalEntitlementRow } from "@/lib/store/types";
import { sha256Hex, verifySignedDownloadToken } from "@/lib/suppliers/crypto";

export const dynamic = "force-dynamic";

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function safeDownloadFilename(r2Key: string): string {
  const segment = r2Key.split("/").pop() ?? "download";
  const cleaned = segment.replace(/[^A-Za-z0-9._-]/g, "_");
  return cleaned.length > 0 ? cleaned : "download";
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
  const env = await getEnv();

  if (!env.MEDIA || isPlaceholder(env.DIGITAL_DOWNLOAD_SECRET)) {
    return textResponse("Digital downloads are not configured.", 503);
  }

  const validToken = await verifySignedDownloadToken(
    env.DIGITAL_DOWNLOAD_SECRET!,
    token,
  );
  if (!validToken) {
    return textResponse("Not found", 404);
  }

  const tokenHash = await sha256Hex(token);
  const entitlement = await firstRow<DigitalEntitlementRow>(
    env.DB
      .prepare("SELECT * FROM digital_entitlements WHERE token_hash = ?")
      .bind(tokenHash),
  );
  if (!entitlement) {
    return textResponse("Not found", 404);
  }

  if (entitlement.expires_at <= Date.now()) {
    return textResponse("Download link has expired.", 410);
  }

  if (entitlement.download_count >= entitlement.max_downloads) {
    return textResponse("Download limit reached.", 403);
  }

  const increment = await env.DB
    .prepare(
      `UPDATE digital_entitlements
       SET download_count = download_count + 1
       WHERE id = ? AND download_count < max_downloads`,
    )
    .bind(entitlement.id)
    .run();

  if ((increment.meta.changes ?? 0) === 0) {
    return textResponse("Download limit reached.", 403);
  }

  const object = await env.MEDIA.get(entitlement.r2_key);
  if (!object) {
    return textResponse("Not found", 404);
  }

  const headers = new Headers();
  const contentType = object.httpMetadata?.contentType;
  headers.set(
    "Content-Type",
    contentType && contentType.trim() ? contentType : "application/octet-stream",
  );
  headers.set(
    "Content-Disposition",
    `attachment; filename="${safeDownloadFilename(entitlement.r2_key)}"`,
  );
  headers.set("Cache-Control", "no-store");

  return new Response(object.body, { status: 200, headers });
}
