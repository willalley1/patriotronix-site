# Web Push Message Encryption (RFC 8291 + RFC 8188) · project notes (Meridian edge)

- **Retrieved:** 2026-12-21 · **Standards:** RFC 8291 (message encryption), RFC 8188 (content encoding `aes128gcm`) — code implements 8188 record sealing.
- **Source:** `upstream-rfc8291.txt` ← <https://www.rfc-editor.org/rfc/rfc8291.txt>
  SHA-256 `D7130962CBE0940465CA375A9FCECFAAA33AFB0FEBD71DD58E2712502FDC0504`

## How Meridian uses it

- `edge/src/push.ts` seals every payload itself with WebCrypto: ECDH between an ephemeral keypair and the subscription’s `p256dh`, HKDF with the subscription `auth` secret, `aes128gcm` content encoding with 4,096-byte records, per-record nonce derivation — exactly the RFC 8291/8188 construction. Payload cap 3,072 bytes keeps a single record.
- Subscription keys (`p256dh`/`auth`) are stored in D1 `push_subscriptions` from the PWA subscribe call (zod-strict schema, base64url shapes enforced).

## Notes

- Because sealing/keys are hand-rolled, any crypto change here is safety-relevant: re-check against both RFCs and the edge push tests (`edge/test/push.test.ts`, incl. secret-redaction cases) before touching.
- Cleartext payloads are sanitized (`sanitizePushText`) before sealing — secrets/PII never enter a push body.
