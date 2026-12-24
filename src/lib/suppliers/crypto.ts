const encoder = new TextEncoder();

function toBufferSource(input: string | Uint8Array): Uint8Array<ArrayBuffer> {
  if (typeof input === "string") {
    const encoded = encoder.encode(input);
    const copy = new Uint8Array(encoded.length);
    copy.set(encoded);
    return copy;
  }
  const copy = new Uint8Array(input.length);
  copy.set(input);
  return copy;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, "0");
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/**
 * Constant-time string comparison using UTF-8 byte lengths and values.
 * Avoids early return on length or first-mismatch.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i += 1) {
    const byteA = bytesA.length > 0 ? (bytesA[i % bytesA.length] ?? 0) : 0;
    const byteB = bytesB.length > 0 ? (bytesB[i % bytesB.length] ?? 0) : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0;
}

/** Compute lowercase hex SHA-256 digest via Web Crypto. */
export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", toBufferSource(input));
  return bytesToHex(new Uint8Array(digest));
}

async function hmacSha256Bytes(
  secret: string,
  payload: string | Uint8Array,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    toBufferSource(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, toBufferSource(payload));
  return new Uint8Array(signature);
}

/** Compute lowercase hex HMAC-SHA256 signature via Web Crypto. */
export async function hmacSha256Hex(
  secret: string,
  payload: string | Uint8Array,
): Promise<string> {
  return bytesToHex(await hmacSha256Bytes(secret, payload));
}

/** Compute standard base64 HMAC-SHA256 signature via Web Crypto. */
export async function hmacSha256Base64(
  secret: string,
  payload: string | Uint8Array,
): Promise<string> {
  return bytesToBase64(await hmacSha256Bytes(secret, payload));
}

/** Compute unpadded base64url HMAC-SHA256 signature via Web Crypto. */
export async function hmacSha256Base64Url(
  secret: string,
  payload: string | Uint8Array,
): Promise<string> {
  return bytesToBase64Url(await hmacSha256Bytes(secret, payload));
}

/** Verify a hex HMAC-SHA256 signature (accepts optional `sha256=` prefix). */
export async function verifyHmacSha256Hex(
  secret: string,
  payload: string | Uint8Array,
  signatureHex: string,
): Promise<boolean> {
  const normalized = signatureHex.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalized)) {
    return false;
  }
  const expected = await hmacSha256Hex(secret, payload);
  return timingSafeEqual(expected, normalized);
}

/** Verify a base64 HMAC-SHA256 signature in constant time. */
export async function verifyHmacSha256Base64(
  secret: string,
  payload: string | Uint8Array,
  signatureBase64: string,
): Promise<boolean> {
  const normalized = signatureBase64.trim();
  if (normalized.length === 0) {
    return false;
  }
  const expected = await hmacSha256Base64(secret, payload);
  return timingSafeEqual(expected, normalized);
}

/** Verify an unpadded base64url HMAC-SHA256 signature in constant time. */
export async function verifyHmacSha256Base64Url(
  secret: string,
  payload: string | Uint8Array,
  signatureBase64Url: string,
): Promise<boolean> {
  const normalized = signatureBase64Url.trim();
  if (normalized.length === 0) {
    return false;
  }
  const expected = await hmacSha256Base64Url(secret, payload);
  return timingSafeEqual(expected, normalized);
}

/** Generate a cryptographically random URL-safe base64url token. */
export function randomUrlSafeToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

const TOKEN_PART_RE = /^[A-Za-z0-9_-]{16,128}$/;

/**
 * Issue a signed digital download token (`<nonce>.<hmacBase64Url>`) and its
 * SHA-256 hex hash for storage in `digital_entitlements.token_hash`.
 */
export async function issueSignedDownloadToken(
  secret: string,
): Promise<{ token: string; tokenHash: string }> {
  const nonce = randomUrlSafeToken(32);
  const sig = await hmacSha256Base64Url(secret, nonce);
  const token = `${nonce}.${sig}`;
  const tokenHash = await sha256Hex(token);
  return { token, tokenHash };
}

/** Validate format and HMAC-SHA256 signature of a digital download token. */
export async function verifySignedDownloadToken(
  secret: string,
  token: string,
): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }
  const [nonce, sig] = parts;
  if (!nonce || !sig || !TOKEN_PART_RE.test(nonce) || !TOKEN_PART_RE.test(sig)) {
    return false;
  }
  return verifyHmacSha256Base64Url(secret, nonce, sig);
}
