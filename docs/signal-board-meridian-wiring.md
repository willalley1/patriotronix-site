# Wiring the Signal Board to Meridian's public records

A brief for the engineer/agent taking this over. Read it end to end before writing code: the endpoint
does **not** return what the board draws, and the plan deliberately keeps the board on fixtures until
it does.

## 0. Ground rules

- `meridian-trading` is **read-only** for this work. Do not edit it, do not commit there, do not copy
  files out of it. If something must change there, write the change request in §5 and stop.
- The board is a demonstration, not a track record (plan §7.3). It keeps its permanent
  `ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE` overlay and shows no P&L, win rate, equity curve or
  position size. If a change would make it look like live performance, do not make it.
- No secrets in this repo. No calls to `control`, `home`, or any owner-authenticated endpoint.
- Never compute, sum, re-round or reformat a published number. Display the string the API returned.
- The plan is the source of truth: `meridian-trading/deliverables/patriotronix-website-plan.md`
  §6.5 (public data), §7.2–7.5 (Meridian page, board, waitlist, claims).

## 1. What exists today

- `src/components/signal-board/SignalBoard.tsx` — shell: HUD, overlay, stale banner, pulses/sparks.
- `src/components/signal-board/Source` contract — `src/components/signal-board/types.ts`:
  `subscribe(onSummary, onTrace, hooks?) => unsubscribe`.
- `FixtureSource.ts` + `fixtures.ts` — deterministic replay of `PipelineTrace` examples.
- `useBoardModel.ts` — validates every event with zod, drops invalid ones, folds per-gate counters,
  and derives `loading | empty | ready | stale | error | stream_error | reconnecting`.
- `schemas.ts` — the **board's** shapes (`PipelineCycleSummary`, `PipelineTrace`). These are
  Meridian's `dashboard/src/signal-board/schemas.ts` at the pinned commit; do not relax them. One
  known divergence: this repo's `meridianId` accepts ULIDs only, while Meridian's also accepts
  UUIDv7. A UUIDv7 `scan_id` would be silently dropped. When Path B lands, copy Meridian's union
  into `schemas.ts` — a site-side change; the fixtures here are ULIDs.
- `src/components/MeridianBoard.tsx` — the only place a source is chosen. Currently always fixtures.

## 2. The endpoint, exactly (verified against Meridian HEAD)

```
GET https://meridian.patriotronix.com/api/public/records?record_type=<type>&limit=<1..200>
GET https://meridian.patriotronix.com/api/public/status
```

Envelope:

```json
{ "ok": true, "status": "live", "records": [ ... ], "disclaimer": "..." }
{ "ok": true, "status": "pre_live", "message": "[PLACEHOLDER …] Live track record begins on <date>.", "records": [], "disclaimer": "..." }
```

`message` is only present on `pre_live`; a strict envelope schema must allow it or it will reject
every response the site gets before go-live.

Each record:

```json
{
  "record_id": "...",
  "record_type": "pipeline_cycle_summary" | "pipeline_trace" | "trade" | "position" | ...,
  "account_mode": "live" | "live_small",
  "source_ts_ns": "1760000000000000000",
  "published_at_ts_ns": "1760001800000000000",
  "publish_delay_s": 1800,
  "data": { ... }
}
```

`data` is a **strict, deliberately small allow-list** (`edge/src/publisherFilter.ts`,
`DATA_SCHEMAS_BY_TYPE`):

| type | fields |
|---|---|
| `pipeline_cycle_summary` | `cycle_id?`, `scanned_count?`, `passed_count?`, `rejected_count?` |
| `pipeline_trace` | `trace_id?`, `instrument_id?`, `stage?`, `outcome?: pass\|reject\|neutral`, `reason?` |

Server-side guarantees you can rely on:

- Rows are filtered on write **and** read to `publish_delay_s >= PUBLISH_DELAY_S` (30 min) and
  `published_at_ts_ns - source_ts_ns >= delay`; only `live`/`live_small`.
- Ordered newest-first; `limit` defaults to 50; unknown `record_type` or bad `limit` → HTTP 400.
- Responses are `public, max-age=30, stale-while-revalidate=60`.
- `status: "pre_live"` with `records: []` until live trading exists; `disclaimer` carries the
  `[PLACEHOLDER — PENDING COUNSEL REVIEW]` tag and the 30-minute-delay sentence.

CORS (`edge/src/env.ts`, `buildPublicCorsHeaders`): only `https://patriotronix.com` and
`https://www.patriotronix.com` are echoed, and the advertised methods are `POST, OPTIONS`. More to
the point, `edge/src/index.ts` serves `GET /api/public/records` **without** `withPublicCors`, so GET
responses carry no `access-control-allow-origin` at all. **A browser GET from the site is blocked
today**, and adding GET to the methods list alone would not fix it. There is no SSE and no public
event stream.

## 3. The gap (why this is not a mapper)

The board needs, per cycle: `scan_id`, `cycle_start_ts_ns`, `cycle_latency_ms`,
`trace_sample_every_count`, `venues[{venue_id, scanned_count, ignored_count}]`, and
`gates[{stage, gate_id, pass_count, reject_count, pending_count, reject_reasons{}}]`.
Each trace needs `scan_id`, `gate_id`, `venue_id`, `instrument_id`, `stage`, `outcome`, `reason`,
`stage_ts_ns`.

The public payload has **none of the per-gate data, no venue breakdown, no latency, no `scan_id` on
traces and no `gate_id` at all**. A mapper can only invent them. Do not.

So the work has two paths. Ship A now; B only after Meridian changes.

## 4. Path A — plan-compliant, shippable now

Keep the board on fixtures. Add a small **public record** surface driven by the endpoint, so the
site is already wired when Meridian goes live.

1. `src/lib/meridian.ts`
   - `MERIDIAN_API_ORIGIN` env with a `https://meridian.patriotronix.com` default, no secret.
   - zod schemas for the envelope and each record type you consume (`mode`, `stats` are the useful
     ones while `pipeline_*` stays too coarse). Reject unknown shapes; never `as`-cast.
   - `fetchPublic(path, { signal, revalidate })` with a 5 s `AbortController` timeout.
2. `src/app/api/public-record/route.ts`
   - Server-side `GET`; calls `/api/public/records?record_type=mode&limit=1` and
     `/api/public/status` (or just status).
   - Returns a narrowed, typed payload: `{ state: "pre_live" | "live" | "unavailable", mode, delayS,
     disclaimer }`.
   - `export const revalidate = 30`; set `Cache-Control: public, s-maxage=30,
     stale-while-revalidate=60`; never cache errors.
   - Map 400/429/5xx and timeouts to `unavailable`; no stack traces, no upstream body in the client.
3. `src/components/PublicRecordPanel.tsx` (used on `/meridian`, under the board)
   - `pre_live` → `PRE-LAUNCH · Live track record begins on <date>.` The date is the owner's, kept in
     `src/lib/site.ts`; if unset, say `Live track record begins on a date to be announced.`
   - `live` → `LIVE · DELAYED ≥ 30 MIN` plus only the fields present, printed verbatim.
   - `unavailable` → `Record feed unavailable.` plus the disclaimer. Never a placeholder number.
   - Text label plus colour, never colour alone; `role="status"`, `aria-live="polite"`.
   - Render nothing when `NEXT_PUBLIC_PUBLIC_RECORD !== "on"` (default off until production CORS /
     the route exists on `meridian.patriotronix.com`).
4. Polling: the browser polls its own `/api/public-record` no more than once a minute, pauses when
   `document.hidden` or off-screen, aborts on unmount. No `setInterval` faster than 30 s.
5. Tests. Add `vitest` as a dev dependency (the repo has no runner today) and cover:
   - schema parsing of captured payloads: `pre_live`, `live`, unknown record type, extra fields,
     malformed JSON;
   - route handler with a stubbed `fetch`: 200 live, 400, 429, 503, timeout, bad JSON;
   - component states: pre_live, live, unavailable, flag off.
   Capture payloads into `src/lib/__fixtures__/` with the Meridian commit in a comment. Do not
   invent live numbers in fixtures — use the pre_live shape, or `scanned_count`-style counts if the
   owner supplies a real capture.
6. Acceptance: `npm run typecheck`, `npm run build`, `npx vitest run` pass; with the flag off the
   site is byte-identical to today; with the endpoint unreachable the page still renders.

## 5. Path B — a live board (owner decision and Meridian work first)

Path B changes the premise of plan §7.3 ("nothing fetched from a live system", and the board comes
down if it implies performance). Do not start it on a schema change alone: it needs an explicit
owner/plan decision first. Once that exists, the board can only go live when Meridian publishes a
board-shaped payload. Open a change request there (do not implement it here):

- Extend `pipeline_cycle_summary.data` (still `.strict()`, still 30-min delayed, live-only) with:
  `scan_id`, `cycle_start_ts_ns`, `cycle_latency_ms`, `trace_sample_every_count`,
  `venues[{venue_id, scanned_count, ignored_count}]`,
  `gates[{stage, gate_id, pass_count, reject_count, pending_count, reject_reasons}]`.
- Extend `pipeline_trace.data` with `scan_id`, `gate_id`, `venue_id`, `stage_ts_ns`.
- Either add `GET` to `access-control-allow-methods` for the two site origins, or keep the site
  server-side and skip CORS. Server-side is preferable: no browser secret, no origin coupling.
- Keep the public cache at ≤30 s and the existing read-time delay filter; add tests for the new
  fields and for rejecting stale/undelayed records.

Once that ships:

1. `src/app/api/board/route.ts` fetches both record types (limit 200), validates, and assembles one
   `PipelineCycleSummary` + the traces for that `scan_id`; `Cache-Control` ≤30 s.
2. `src/lib/remoteBoardSource.ts` implements `SignalBoardSource`: poll every 60 s, emit the summary,
   then the traces; call `hooks.onStreamError()` on a failed poll and `onStreamOpen()` on recovery.
3. `MeridianBoard.tsx` chooses the source from `NEXT_PUBLIC_BOARD_SOURCE` (`fixture` default,
   `remote` opt-in). Keep fixtures for local dev and previews.
4. Copy: the overlay becomes `PUBLIC RECORDS · DELAYED ≥ 30 MIN` **only** while the data is live and
   the delay is proven by `published_at_ts_ns - source_ts_ns`; otherwise keep the illustrative
   overlay. The STALE threshold must be at least 2× the poll interval, and the banner must say
   "delayed", never "live".
5. Tests: mapper against a captured live payload; poll failure → `stream_error`; recovery;
   `pre_live` → empty state; stale after two missed cycles.

Never use `dashboard`'s `apiClient.streamOwnerEvents()` — it is owner-authenticated and the public
site must not touch it.

## 6. Definition of done

- Board unchanged on fixtures unless Path B's Meridian change is merged and verified.
- No fabricated gates, venues, rates or timestamps anywhere.
- Overlay present and undismissable in every state.
- Flag off = current behaviour; flag on + pre_live = "Live track record begins…"; no numbers.
- `typecheck`, `build`, tests pass; screenshots at 390 and 1440 in the report.
- Report: what shipped, what is blocked, the exact Meridian change request text, and which checks ran.
