# Defense mission: what the site may say and sell (brief)

Owner decisions in chat to claude-code, 2026-12-18. This file is the source of truth for anything
defense-related on the site or in the store. `AGENTS.md` makes it a non-negotiable.

## 1. The owner's direction (source)

> This is a patriotic AMERICAN company, not red or blue, r or d, north or south, American. […] the
> ambitions are directed towards providing individual soldiers with better, more futuristic means of
> defense from drones, explosives, traditional munitions, as well as anticipated Autonomous threats
> such as cybernetics. […] focused on protecting the personnel when they're away from the equipment,
> bases, and vehicles […] the goal is aimed at providing government enlisted, NCO, and CO as well as
> approved private contractors (Strictly American) with a better chance of making it home to their
> families. If interested email: founder@patriotronix.com

**Long term:** government defense contracts, and weapon and defense design and supply, in the way of
the major US primes. **Now:** raise capital for the first protective product.

## 2. Public website: mission only

Owner decision: **"Mission only, no MVP."**

**Allowed:**
- The mission: protecting individual American service members (enlisted, NCO and officers) and
  approved American contractors, especially when they are away from vehicles, bases and equipment,
  against drones, explosives, conventional munitions and emerging autonomous threats.
- The why: a better chance of making it home to their families.
- That Patriotronix is building toward this and welcomes interested investors and partners.

**Never on the site** (until the owner decides otherwise and counsel has reviewed):
- Any product concept: no backpack, no form factor, no "wearable", no "counter-UAS system".
- Specs, frequencies, ranges, methods, diagrams, renders or development timelines.
- Capability or performance claims, test results, or a "stops X" or "defeats Y" statement.
- Customer, unit, agency or contract names; any implied government endorsement, seal or insignia.
- Fundraising terms: no amounts, valuations, returns or "invest now" language. An inquiry address is
  fine; an offer of securities is not, and needs securities counsel first.

**Page:** `patriotronix.com/mission` (owner decision 2026-12-18; not `/defense`). It is linked from the footer
and the About page. It isn't in the store, and it is indexable once the owner approves the wording.

**Draft copy** (the owner reviews the wording before the page goes live; keep it visibly labelled as a
draft until then):

> **Bring them home.**
> Patriotronix is an American technology company. Our long-term mission is to give the people who
> serve, from enlisted to officers and the American contractors beside them, better protection where
> they're most exposed: away from the vehicle, the base and the heavy equipment. Drones, explosives,
> conventional munitions and the autonomous threats that are coming next. Every design decision
> answers one question: does this help them make it home to their families?
>
> We're early, and we're building the company to get there.
> Investors and partners: **founder@patriotronix.com**

**Contact:**
- Show `founder@patriotronix.com` for now (owner decision), written so simple scrapers can't harvest
  it: a `mailto:` built at runtime, or the address split in markup.
- When the owner creates an `investors@` alias, swap it in. It is one constant, so put it in one place.

## 3. Store: passive and protective only

Owner decision: **passive and protective.** Add a tenth department to `docs/store-departments.md`.

| Department | Handle | Allowed | Never |
|---|---|---|---|
| **Defense & Protection** | `defense-protection` | Drone **detection and alerting** that only receives (RF, acoustic, visual); body armor, helmets, eye and hearing protection; trauma, IFAK and medical kits; protective cases | Anything that jams, spoofs, intercepts, takes over, damages or downs a drone or any signal (federal law bars private use in every state); weapons, weapon parts and accessories; ITAR or EAR-licensed items |

**Rules for this department:**
- **United States only.** Ship only to US addresses. Add a per-product `allowed_states` list, empty by
  default: an item ships nowhere until counsel fills the list. For example, body armor has state
  limits (New York and Connecticut among them), and federal law bars purchase by people with violent
  felony convictions (18 U.S.C. §931). Checkout refuses a cart whose shipping state isn't allowed for
  every item in it, with a plain reason.
- **Who buys.** The mission is for service members and approved American contractors, but the store is
  open to the US public for passive and protective items. Selling only to verified military or
  contractor buyers (for example through an ID-verification service) is a later owner decision. Don't
  build it or claim it now.
- **Claims.** Protection ratings only with the manufacturer's certification on file (for example the
  NIJ standard for armor). No "military-grade", "battle-proven" or "used by" without documented proof.
- **Hidden until approved.** The department stays `hidden` until counsel signs the state lists and the
  claims register.

## 4. Brand voice (also in `AGENTS.md`)

- American, never partisan.
- Plain and respectful toward people who serve. No glorifying violence, no fear-selling, no
  "tacticool" slang.
- The flag yes; party or regional politics never.

## 5. Later (owner decisions, not site work)

These steps toward the long-term goal belong to the company, not the site:
- SAM.gov registration and a CAGE code
- NIST SP 800-171 / CMMC readiness
- ITAR registration only once Patriotronix manufactures or exports defense articles
- SBIR/STTR proposals for dismounted-soldier protection
- patents before any public product disclosure
- securities counsel before any public fundraising
