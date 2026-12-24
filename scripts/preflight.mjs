#!/usr/bin/env node
/**
 * Launch preflight: verifies production reachability + local secret-name
 * readiness for the switch-on runbooks in docs/launch/. Prints secret NAMES
 * and placeholder status only — never values. Exit 1 on any FAIL.
 *
 * Usage:
 *   node scripts/preflight.mjs [--json] [--timeout=10000]
 *     [--site-origin=https://patriotronix.com]
 *     [--store-origin=https://store.patriotronix.com]
 *     [--meridian-origin=https://meridian.patriotronix.com]
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const jsonOut = args.includes("--json");
const timeoutMs = Number(opt("timeout", "10000")) || 10000;
const siteOrigin = opt("site-origin", "https://patriotronix.com").replace(/\/$/, "");
const storeOrigin = opt("store-origin", "https://store.patriotronix.com").replace(/\/$/, "");
const meridianOrigin = opt("meridian-origin", "https://meridian.patriotronix.com").replace(/\/$/, "");

const results = [];
function record(name, status, detail) {
  results.push({ name, status, detail });
}

async function probe(url, init = {}) {
  return fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(timeoutMs),
    ...init,
  });
}

async function main() {
  // --- Production HTTP surface -------------------------------------------------
  try {
    const res = await probe(`${siteOrigin}/`);
    const robots = res.headers.get("x-robots-tag") ?? "";
    record(
      "apex serves 200 and is indexable",
      res.status === 200 && !robots.includes("noindex") ? "pass" : "fail",
      `GET / -> ${res.status}, x-robots-tag: ${robots || "(none)"}`,
    );
  } catch (err) {
    record("apex serves 200 and is indexable", "fail", String(err.message ?? err));
  }

  try {
    const res = await probe("https://www.patriotronix.com/");
    const loc = res.headers.get("location") ?? "";
    record(
      "www 301s to apex",
      res.status === 301 && loc.startsWith(siteOrigin) ? "pass" : "fail",
      `GET www/ -> ${res.status} location: ${loc || "(none)"}`,
    );
  } catch (err) {
    record("www 301s to apex", "fail", String(err.message ?? err));
  }

  try {
    const res = await probe(`${storeOrigin}/`);
    const robots = res.headers.get("x-robots-tag") ?? "";
    record(
      "store host serves 200 and is indexable",
      res.status === 200 && !robots.includes("noindex") ? "pass" : "fail",
      `GET store/ -> ${res.status}, x-robots-tag: ${robots || "(none)"}`,
    );
  } catch (err) {
    record("store host serves 200 and is indexable", "fail", String(err.message ?? err));
  }

  try {
    const res = await probe(`${siteOrigin}/admin`);
    const loc = res.headers.get("location") ?? "";
    record(
      "admin is behind Cloudflare Access",
      [301, 302, 307, 308].includes(res.status) ? "pass" : "warn",
      `GET /admin -> ${res.status}${loc ? ` location host: ${new URL(loc).host}` : ""}`,
    );
  } catch (err) {
    record("admin is behind Cloudflare Access", "warn", String(err.message ?? err));
  }

  // --- Meridian edge (public-record + form routes) ----------------------------
  try {
    const res = await probe(`${meridianOrigin}/api/public/status`);
    const body = await res.text();
    let state = "(unparsable)";
    try {
      state = JSON.parse(body).status ?? state;
    } catch {
      // keep unparsable
    }
    record(
      "meridian public status endpoint",
      res.status === 200 ? "pass" : "fail",
      `GET /api/public/status -> ${res.status}, status: ${state}` +
        (state === "pre_live" ? " (expected until the live date is set)" : ""),
    );
  } catch (err) {
    record("meridian public status endpoint", "fail", String(err.message ?? err));
  }

  for (const route of ["/api/waitlist", "/api/contact"]) {
    try {
      const res = await probe(`${meridianOrigin}${route}`, {
        method: "OPTIONS",
        headers: {
          Origin: siteOrigin,
          "Access-Control-Request-Method": "POST",
        },
      });
      const acao = res.headers.get("access-control-allow-origin") ?? "";
      record(
        `meridian ${route} CORS preflight`,
        res.status === 204 && acao === siteOrigin ? "pass" : "fail",
        `OPTIONS ${route} -> ${res.status}, allow-origin: ${acao || "(none)"}`,
      );
    } catch (err) {
      record(`meridian ${route} CORS preflight`, "fail", String(err.message ?? err));
    }
  }

  // --- Legal indexing state (informational; flip is counsel-gated) ------------
  try {
    const res = await probe(`${siteOrigin}/legal/privacy`);
    const html = await res.text();
    record(
      "legal pages indexing state (informational)",
      "warn",
      `/legal/privacy noindex present: ${/noindex/i.test(html)} — expected true until ` +
        `NEXT_PUBLIC_LEGAL_INDEXED=on at build (docs/launch/3-legal-and-indexing.md)`,
    );
  } catch (err) {
    record("legal pages indexing state (informational)", "warn", String(err.message ?? err));
  }

  // --- Local config (names only, never values) --------------------------------
  const wranglerPath = join(root, "wrangler.jsonc");
  if (existsSync(wranglerPath)) {
    const text = readFileSync(wranglerPath, "utf8");
    const hosts = ["patriotronix.com", "www.patriotronix.com", "store.patriotronix.com"];
    const missing = hosts.filter((h) => !text.includes(`"pattern": "${h}"`));
    record(
      "wrangler.jsonc custom-domain routes",
      missing.length === 0 ? "pass" : "fail",
      missing.length === 0 ? "all three host routes present" : `missing: ${missing.join(", ")}`,
    );
  }

  const devVarsPath = join(root, ".dev.vars");
  if (existsSync(devVarsPath)) {
    const names = [
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
      "RESEND_API_KEY",
      "ACCESS_TEAM_DOMAIN",
      "ACCESS_AUD",
      "TURNSTILE_SECRET_KEY",
      "PRINTFUL_API_TOKEN",
      "PRINTIFY_API_TOKEN",
      "PRODIGI_API_KEY",
      "MOUSER_SEARCH_API_KEY",
      "MOUSER_ORDER_API_KEY",
      "CJ_API_KEY",
      "DIGITAL_DOWNLOAD_SECRET",
    ];
    const values = new Map();
    for (const line of readFileSync(devVarsPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) values.set(m[1], m[2].trim());
    }
    const placeholder = (v) =>
      !v || /placeholder|example\.com|changeme/i.test(v);
    const unset = names.filter((n) => !values.has(n));
    const placeholders = names.filter((n) => values.has(n) && placeholder(values.get(n)));
    const ready = names.filter((n) => values.has(n) && !placeholder(values.get(n)));
    record(
      "local .dev.vars secret names (values never shown)",
      placeholders.length === 0 && unset.length === 0 ? "pass" : "warn",
      `set: ${ready.length}/${names.length}` +
        (placeholders.length ? `; placeholder: ${placeholders.join(", ")}` : "") +
        (unset.length ? `; absent: ${unset.join(", ")}` : "") +
        " (production values live in Worker secrets; this is the local-dev file only)",
    );
  } else {
    record("local .dev.vars", "warn", "no .dev.vars found (local dev only; production uses wrangler secrets)");
  }

  const failed = results.filter((r) => r.status === "fail").length;
  if (jsonOut) {
    console.log(JSON.stringify({ results, failed }, null, 2));
  } else {
    for (const r of results) {
      const mark = r.status === "pass" ? "PASS" : r.status === "warn" ? "WARN" : "FAIL";
      console.log(`[${mark}] ${r.name} — ${r.detail}`);
    }
    console.log(`\npreflight: ${results.filter((r) => r.status === "pass").length} pass, ` +
      `${results.filter((r) => r.status === "warn").length} warn, ${failed} fail`);
  }
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(`preflight crashed: ${err?.stack ?? err}`);
  process.exit(2);
});
