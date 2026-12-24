# 3 — Legal & indexing (agent mechanics, counsel decisions)

**`/meridian` is no longer behind this gate.** On 2026-12-22 the owner chose to index
it ahead of counsel's review. Counsel should still review its claims.

The code side is ready: `/legal/**` sits behind the build-time
gate in `src/lib/indexing.ts` (`NEXT_PUBLIC_LEGAL_INDEXED`, default off →
`noindex` + excluded from sitemap, byte-identical to today). What remains is
counsel-supplied facts and sign-off. **Agents never invent legal values.**

## Step 1 — Generate the counsel packet

```bash
npm run legal:todo   # every [TO CONFIRM …] / PLACEHOLDER COPY, grouped by file
```

Send counsel: the six draft URLs (live, `noindex`), the generated checklist,
and the decisions needed per document. Categories the checklist currently
covers (regenerate — don't trust this list as complete):

- **All documents:** legal entity name, business/mailing address, state/country
  of organization, legal contact emails, effective date.
- **Privacy:** privacy-request contact + route, tax jurisdictions, retention
  periods (order/tax records, support archives, unsent rows, suppression),
  legal-basis wording, state-specific notice language, cross-border mechanism.
- **Terms:** trademark status, jurisdiction-specific consumer wording, liability
  cap, enforceability, governing-law state/county, arbitration/class-action position.
- **Store:** tax registrations, pricing-error/cancellation wording, handling
  time/carriers/ship-from, shipping terms, compliance/restriction list,
  returns window + RMA + who pays return shipping, warranty duration/admin,
  refund timing/partial refunds, chargebacks, destination-state limitations,
  recall/safety-notice procedure, store support contact.
- **Claims register:** system of record, approver name/role, counsel name +
  sign-off date, per-row evidence/status updates.
- **Accessibility:** conformance exceptions counsel accepts (text stays as drafted unless counsel changes it).

## Step 2 — Record the sign-off (before any flip)

Create `docs/launch/legal-signoff-record.md` from this template, filled with
the real values counsel/owner supplied (agents transcribe, never compose):

```markdown
# Legal sign-off record
- Counsel (name/firm): <supplied>
- Owner approver: <supplied>
- Sign-off date: <supplied>
- Effective date (all documents unless noted): <supplied>
- Documents approved + version/notes: privacy / terms / store / accessibility / meridian / claims (+ /meridian page claims)
- Conditions or required text changes: <supplied or "none">
- Claims register system of record: <supplied>
```

## Step 3 — Apply counsel's values (agent edits, verbatim)

1. Replace each `[TO CONFIRM …]` in `src/app/legal/**` with the supplied value
   (no paraphrasing of legal text; if counsel supplies replacement paragraphs,
   swap them in as-is).
2. Rename draft titles if counsel directed new titles
   (e.g. `Privacy policy (draft)` → approved title) in each page's `metadata`.
3. Update claims-register row statuses only where evidence was supplied.
4. Re-run `npm run legal:check` — must exit 0 (no markers left), then the full
   gate: `npm run tokens:check && npm run typecheck && npm test && npm run build`.

## Step 4 — Flip indexing (one env var + rebuild)

```bash
# build environment only, after Step 2 file exists:
NEXT_PUBLIC_LEGAL_INDEXED=on npm run cf:build   # + credentialed deploy
npm run preflight   # legal line should now report noindex absent
curl -s https://patriotronix.com/sitemap.xml | grep legal   # routes present
curl -s https://patriotronix.com/legal/privacy | grep -i robots          # indexable
```

Effects when on (all already coded): metadata robots indexable on
`/legal/**`; DRAFT labels/facts switch to approved wording;
those routes join the apex sitemap. Preview hosts remain `noindex` via
`src/proxy.ts` regardless — never widen that allowlist.
**Rollback:** rebuild with the var off/unset and redeploy.

## Step 5 — After flip

- Submit/confirm sitemap in Search Console (owner account action).
- DMARC tightening (`p=none` → quarantine/reject) is a separate owner decision
  after mail monitoring — not part of this flip (`docs/domain-cutover.md` §8).
