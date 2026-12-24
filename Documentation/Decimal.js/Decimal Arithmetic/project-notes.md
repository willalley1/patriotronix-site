# Decimal.js · project notes (Meridian dashboard)

- **Retrieved:** 2026-12-21 · **Version:** `decimal.js 10.6.0` (exact pin, dashboard).
- **Source:** `upstream-readme.md` ← <https://raw.githubusercontent.com/MikeMcl/decimal.js/master/README.md>
  SHA-256 `EDDCC8FC43B6C3B07723DF118C96B77AC0D5CFEB4F53E7D3D7E55879999B024C`
  Full API reference: <https://mikemcl.github.io/decimal.js/>

## How Meridian uses it

- Arbitrary-precision decimal arithmetic for dashboard money/quantity display
  and formatting — the JS counterpart to Rust `rust_decimal` in core. Money
  crosses the wire as decimal **strings** in the shared schemas (never binary
  floats); Decimal.js is for display/derived formatting, not for re-deriving
  authoritative P&L (core computes, dashboard renders verbatim per the
  public-record/display rules).

## Notes

- Precision/rounding modes must be configured explicitly (library defaults are
  20 significant digits, round-half-up) — check dashboard usage before changing config; financial rounding direction is a correctness issue, not cosmetics.
- patriotronix-site does not use Decimal.js (prices are integer cents in D1).
