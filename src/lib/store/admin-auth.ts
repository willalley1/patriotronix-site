import { createRemoteJWKSet, jwtVerify } from "jose";
import { headers } from "next/headers";

import { getEnv, isPlaceholder, type StoreEnv } from "./env";

export class AdminAuthError extends Error {}

export type AdminIdentity = { email: string; via: "access" | "dev" };

function devBypass(env: StoreEnv): AdminIdentity | null {
  // `next dev` only. The deployed Worker runs a production build, so this is never on there.
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  const email = env.ADMIN_DEV_EMAIL?.trim();
  return email ? { email, via: "dev" } : null;
}

/**
 * Verify Cloudflare Access on every admin request. Access protects the hostname,
 * but the Worker also answers on workers.dev, so the JWT is the security boundary.
 * Source: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/ (2026-12-10)
 */
export async function getAdminIdentity(): Promise<AdminIdentity | null> {
  const env = await getEnv();
  const teamDomain = env.ACCESS_TEAM_DOMAIN?.trim().replace(/\/$/, "");
  const audience = env.ACCESS_AUD?.trim();

  if (isPlaceholder(teamDomain) || isPlaceholder(audience)) {
    return devBypass(env);
  }

  const token = (await headers()).get("cf-access-jwt-assertion");
  if (!token) {
    return null;
  }

  try {
    const jwks = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    const { payload } = await jwtVerify(token, jwks, {
      issuer: teamDomain,
      audience,
      algorithms: ["RS256"],
    });
    const email = typeof payload.email === "string" ? payload.email : "";
    return email ? { email, via: "access" } : null;
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<AdminIdentity> {
  const identity = await getAdminIdentity();
  if (!identity) {
    throw new AdminAuthError("Cloudflare Access sign-in is required.");
  }
  return identity;
}

export async function accessConfigured(): Promise<boolean> {
  const env = await getEnv();
  return !isPlaceholder(env.ACCESS_TEAM_DOMAIN) && !isPlaceholder(env.ACCESS_AUD);
}
