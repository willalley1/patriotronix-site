import { isPlaceholder } from "./store/env";

export type TurnstileResult =
  | { ok: true; skipped: boolean }
  | { ok: false; reason: "missing_token" | "rejected" | "unavailable" };

/**
 * Verify a Turnstile token server-side when a secret is configured. Without a
 * secret the check is skipped, so local development and closed forms still work.
 */
export async function verifyTurnstile(
  secret: string | undefined,
  token: string,
  options: { remoteIp?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<TurnstileResult> {
  if (!secret || isPlaceholder(secret)) {
    return { ok: true, skipped: true };
  }
  const trimmed = token.trim();
  if (!trimmed) {
    return { ok: false, reason: "missing_token" };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 5000);
  try {
    const form = new URLSearchParams();
    form.set("secret", secret.trim());
    form.set("response", trimmed);
    if (options.remoteIp) {
      form.set("remoteip", options.remoteIp);
    }
    const response = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, reason: "unavailable" };
    }
    const result = (await response.json()) as { success?: unknown };
    return result.success === true ? { ok: true, skipped: false } : { ok: false, reason: "rejected" };
  } catch {
    return { ok: false, reason: "unavailable" };
  } finally {
    clearTimeout(timeout);
  }
}
