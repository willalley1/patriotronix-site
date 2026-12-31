import { getAdminIdentity, type AdminIdentity } from "./store/admin-auth";
import { getEnv, isPlaceholder, type StoreEnv } from "./store/env";

export type BlogActor = {
  email: string;
  via: "access" | "dev" | "muse";
};

function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? request.headers.get("Authorization");
  if (!header) {
    return null;
  }
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

async function tokensMatch(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const left = await crypto.subtle.digest("SHA-256", encoder.encode(provided));
  const right = await crypto.subtle.digest("SHA-256", encoder.encode(expected));
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export function musePublishAllowed(env: StoreEnv): boolean {
  return env.BLOG_MUSE_PUBLISH?.trim() === "on";
}

export async function museTokenConfigured(): Promise<boolean> {
  const env = await getEnv();
  return !isPlaceholder(env.BLOG_API_TOKEN);
}

/**
 * Admin pages use Cloudflare Access (or the local ADMIN_DEV_EMAIL bypass).
 * Muse uses a rotatable Worker secret in `Authorization: Bearer`.
 * A missing or placeholder token fails closed.
 */
export async function getBlogActor(request?: Request): Promise<BlogActor | null> {
  const identity: AdminIdentity | null = await getAdminIdentity();
  if (identity) {
    return { email: identity.email, via: identity.via };
  }
  if (!request) {
    return null;
  }
  const provided = bearerToken(request);
  if (!provided) {
    return null;
  }
  const env = await getEnv();
  const expected = env.BLOG_API_TOKEN?.trim() ?? "";
  if (isPlaceholder(expected)) {
    return null;
  }
  if (!(await tokensMatch(provided, expected))) {
    return null;
  }
  return { email: "muse", via: "muse" };
}

export async function requireBlogActor(request?: Request): Promise<BlogActor> {
  const actor = await getBlogActor(request);
  if (!actor) {
    throw new BlogAuthError("Authentication is required.");
  }
  return actor;
}

export class BlogAuthError extends Error {}
