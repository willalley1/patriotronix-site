# Store departments on store.patriotronix.com (brief)

Owner request, 2026-12-18 (chat, via claude-code): put the store on `store.patriotronix.com`, with one
path per department: Apparel, Arts, Home and Decor, Electronics, Software, and Makers (or a better name
for ESP32 and other development boards). Add other departments that fit the brand, keeping in mind
that "patriotronix long term goal is to get into the defense sector".

This brief replaces the six flat shelves seeded in `migrations/0001_store.sql` with two levels:
**departments**, each holding **collections**. The six existing shelves become collections inside
Electronics and Maker Lab, so nothing that was approved is lost.

## 1. URLs

```
store.patriotronix.com/                               department grid
store.patriotronix.com/{department}                   department page (its collections + featured products)
store.patriotronix.com/{department}/{collection}      collection page (today's /store/collections/[handle])
store.patriotronix.com/products/{handle}              product page (one canonical URL, whatever the department)
store.patriotronix.com/cart, /search                  unchanged behavior
patriotronix.com/store/**                             301 → the same path on store.patriotronix.com
```

- These are **paths on one subdomain**, not subdomains. One host gives one certificate, one cart
  cookie, one Stripe success URL and one sitemap, and the departments share ranking.
- Handles are lowercase and hyphenated, and never renamed once live. If one must change, add a 301
  from the old handle.

## 2. Departments

| Order | Department (title) | Handle | What goes in it | Collections (start) |
|---|---|---|---|---|
| 1 | **Electronics** | `electronics` | Finished consumer electronics | PC components & peripherals; Smart home & IoT; Audio, gadgets & EDC *(the three existing shelves)* |
| 2 | **Maker Lab** | `maker-lab` | ESP32 and other dev boards, sensors, breakouts, kits, prototyping | Dev boards & sensors; Robotics, drones & power; Cables, tools & test gear *(the three existing shelves)*; Kits & learning |
| 3 | **Comms & RF** | `comms-rf` | Receive-only SDRs, antennas, LoRa/Meshtastic nodes, licensed-band radios (GMRS, amateur) with the licence notes | SDR & receivers; Mesh & LoRa; Antennas & cabling |
| 4 | **Field & Power** | `field-power` | Rugged EDC, lights, cases, portable power, solar, batteries | Everyday carry; Portable power & solar; Rugged cases |
| 5 | **Security & Privacy** | `security-privacy` | Hardware security keys, Faraday bags, RFID shielding, privacy screens, secure storage | Hardware keys; Signal shielding; Secure storage |
| 6 | **Software** | `software` | Patriotronix apps, firmware and digital downloads | Apps & tools; Firmware; Digital downloads |
| 7 | **Apparel** | `apparel` | Branded clothing and headwear | Tees & tops; Outerwear; Headwear |
| 8 | **Home & Decor** | `home-decor` | Branded and circuit-themed home goods | Desk & workspace; Wall & decor; Drinkware |
| 9 | **Arts** | `arts` | Prints, PCB art, posters, stickers | Prints & posters; PCB art; Stickers & patches |
| 10 | **Defense & Protection** | `defense-protection` | **Passive and protective only** (owner, 2026-12-18): receive-only drone detection and alerting, body armor, helmets, eye and hearing protection, medical kits. US addresses only, with per-item state allowlists. Rules in `docs/defense-mission.md` §3 | Drone detection; Armor & helmets; Eye & hearing; Medical |

**Why "Maker Lab":** it covers ESP32 boards and also sensors, kits and test gear, it reads well to
hobbyists and engineers, and it can later host "lab-grade" or qualified parts without a rename.
Alternatives, if the owner prefers: **Dev Boards** (most literal), **Embedded** (most technical),
**Workbench** (warmest).

**Why the three added departments:**
- **Comms & RF** and **Field & Power** build the rugged, mission-ready side of the brand toward defense.
- **Security & Privacy** builds the trust side.

All three are legal consumer categories today and grow into the B2G path in section 5.

The store sells to consumers. These departments are **not** a claim of military qualification,
government use or endorsement (section 5).

## 3. Data model and code (site agents)

1. **Migration `migrations/0002_departments.sql`** (never edit 0001):
   - Create table `departments (id TEXT PK, handle TEXT UNIQUE NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'hidden' CHECK (status IN ('hidden','active')))`.
   - `ALTER TABLE collections ADD COLUMN department_id TEXT REFERENCES departments(id)`.
   - Insert the ten departments from section 2, all `hidden`.
   - Add the products columns `allowed_states TEXT NOT NULL DEFAULT '[]'` (JSON array of US state
     codes; an empty array means no restriction outside Defense & Protection, and **ships nowhere**
     inside it), `export_note TEXT NOT NULL DEFAULT ''`, `manufacturer TEXT` and `country_of_origin TEXT`.
     Checkout refuses a cart with any item not allowed in the shipping state, and any non-US address.
   - Assign the six existing collections to their departments as section 2 lists. Insert the new
     collections, keeping a collection handle unique within its department.
   - Write a down note in the file, because D1 migrations don't roll back automatically.
2. **Show only what can be bought.** A department is listed only when it is `active` **and** has at
   least one active product. Empty departments return 404, not an empty page. The owner flips
   `status` in admin when the first product lands. No placeholder products and no invented stock or
   prices (`AGENTS.md`).
3. **Routing.**
   - The site serves the store tree when the host is `store.patriotronix.com`: rewrite to the existing
     `src/app/store/**` routes in `src/proxy.ts`, or move them into host-aware routes, whichever the
     installed Next 16 docs support. Read `node_modules/next/dist/docs/` first.
   - `patriotronix.com/store/**` → 301 to the store host.
   - `/admin*` stays on the apex host only.
4. **Indexing.**
   - Add `store.patriotronix.com` to `INDEXABLE_HOSTS` in `src/proxy.ts`. This one production host is
     owner-approved. Never add a preview host.
   - Make the store's `sitemap.xml` list active departments, collections and products only.
   - Set canonical URLs to the store host.
5. **Cart and checkout.**
   - Keep cart cookies host-only on `store.patriotronix.com`.
   - Point the Stripe Checkout success and cancel URLs at the store host.
   - Checkout stays off (`checkout_enabled = 0`) until Stripe and shipping exist.
6. **Admin.** Department selector on collections, department status toggle, department sort order.
7. **Tests.**
   - routing: host rewrite, the 301 from `/store`, 404 for a hidden or empty department
   - the migration on a fresh local D1
   - sitemap contents
   - the noindex header still sent on workers.dev

   Then run `npm run tokens:check`, `typecheck`, `test` and `cf:build`.

## 4. Domain

`store.patriotronix.com` is a third Workers Custom Domain on the same Worker. It is added to
`docs/domain-cutover.md` (sections 1, 2 and 7). It is a new name with no existing record, so attaching
it removes nothing.

## 5. Compliance guardrails (the defense direction makes these matter early)

Not legal advice. Before the regulated departments (Comms & RF, Field & Power, Security & Privacy,
anything drone-related) go `active`, the owner gets counsel's sign-off, recorded in the claims register
(plan §14).

- **No defense or government claims.** No "military-grade", "mil-spec", "DoD-approved", "battle-tested",
  "tactical-certified" or similar unless a document proves it and counsel approves the claim. No
  government seals, unit insignia or flags that imply endorsement.
- **Export controls.** Don't list items that are ITAR-controlled (USML) or that need an EAR licence
  for common destinations. Examples: night-vision and thermal above the control thresholds,
  weapon-related parts, some encryption and RF items. Add a product-level `export_note` field and
  restrict shipping to the US until counsel sets the policy.
- **RF law.** Sell transmitters only with FCC equipment authorization; GMRS and amateur radios carry
  their licence requirement on the page. **Never** jammers, cell or GPS blockers, or signal boosters
  that aren't FCC-certified.
- **Drones.** Sell only FAA Remote ID–compliant aircraft. Show the registration and Part 107 notes.
  Check the FCC Covered List before listing any brand.
- **Supply chain.** Record each product's manufacturer and country of origin now. A future
  "NDAA §889 compliant" or "Blue UAS" badge is shown only with documentation, never assumed.
- **Weapons:** none, including weapon accessories.
- **Counter-drone:** detection and alerting only (receive-only). Nothing that jams, spoofs, takes over
  or downs a drone: federal law bars private use in every state. Full rules: `docs/defense-mission.md`.
- **Nonpartisan:** see the `AGENTS.md` rule. It applies to product choices and product copy too.

**The mission** (owner, 2026-12-18) is protecting individual American service members and approved
American contractors when they are away from vehicles, bases and equipment. The public site states the
mission only, on `patriotronix.com/mission`; see `docs/defense-mission.md`.

**The B2G path is separate from the consumer store** (for later; each step is an owner decision):
- SAM.gov registration and a CAGE code
- NIST SP 800-171 / CMMC Level 1–2 readiness for handling controlled unclassified information
- ITAR registration only if Patriotronix ever manufactures or exports defense articles
- a capabilities statement
- SBIR/STTR topics that match Patriotronix's embedded, RF and secure-hardware skills

A future government capabilities page (for example `gov.patriotronix.com`) belongs to that track,
not to the store.

## 6. Order of work

1. Site agents: section 3 on a local D1, with everything hidden.
2. Section 4: antigravity attaches the third hostname during the domain cutover.
3. The owner adds real products in admin and flips each department to `active`.
4. Counsel's review before the regulated departments go `active` (section 5).
