# WebAuthn passkeys (webauthn-rs) · project notes (Meridian core)

- **Retrieved:** 2026-12-21 · **Version:** `webauthn-rs =0.6.3` (exact pin), behind Cargo feature `owner-passkey`.
- **Source:** `upstream-readme.md` ← <https://raw.githubusercontent.com/yaleman/webauthn-rs/master/README.md>
  SHA-256 `67BF297FC373D717167E5250EEC1A1B387FA8A3AA5AEEAA29E88512E8EF42E20`
  Standard: W3C WebAuthn (passkeys) — library implements the server side.

## How Meridian uses it

Optional owner step-up authentication, **not** a login replacement:

- `core/crates/api/src/owner/passkey.rs` (feature `owner-passkey`): challenge issuance + assertion verification for sensitive owner-plane actions (mode change to live, kill-switch reaffirm paths) on top of Cloudflare Access identity. Routes are registered only when a verifier is configured (`with_passkey_verifier`); without the feature the API reports passkey status `disabled`.
- Config (`.env.core.example`): `MERIDIAN_WEBAUTHN_RP_ID=control.patriotronix.com`,
  `MERIDIAN_WEBAUTHN_ORIGIN=https://control.patriotronix.com`,
  `MERIDIAN_PASSKEY_CREDENTIAL_PATH=/etc/meridian/passkey/owner-passkey.json` (credential store file, host-managed).
- Reauth grants are short-window, subject-bound (Access JWT subject), single-consumption — see `owner.rs` passkey module.

## Notes

- RP ID/origin must match the control-plane hostname exactly or assertions fail closed.
- Credential file is a secret-equivalent host file (chmod 600, sops-rendered paths in infra) — never commit, never copy into this Documentation folder.
- patriotronix-site admin does **not** use passkeys (Access JWT only).
