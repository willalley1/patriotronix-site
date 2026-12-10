import assert from "node:assert/strict";
import { test } from "node:test";

import { NextRequest } from "next/server";

import { proxy } from "./proxy";

function callProxy(url: string, host: string) {
  return proxy(new NextRequest(url, { headers: { host } }));
}

test("www redirects to the apex with path and query before any index check", () => {
  const response = callProxy(
    "https://www.patriotronix.com/meridian?status=confirmed",
    "www.patriotronix.com",
  );

  assert.equal(response.status, 301);
  assert.equal(
    response.headers.get("location"),
    "https://patriotronix.com/meridian?status=confirmed",
  );
  assert.equal(response.headers.get("x-robots-tag"), null);
});

test("a trailing dot and mixed case still redirect", () => {
  const response = callProxy("https://www.patriotronix.com/store", "WWW.Patriotronix.com.");

  assert.equal(response.status, 301);
  assert.equal(response.headers.get("location"), "https://patriotronix.com/store");
});

test("a www host outside the allowlist still redirects", () => {
  const response = callProxy("https://www.example.com/legal", "www.example.com");

  assert.equal(response.status, 301);
  assert.equal(response.headers.get("location"), "https://example.com/legal");
});

test("the apex is served with no robots header", () => {
  const response = callProxy("https://patriotronix.com/", "patriotronix.com");

  assert.notEqual(response.status, 301);
  assert.equal(response.headers.get("x-robots-tag"), null);
});

test("a preview host is noindex and is not redirected", () => {
  const response = callProxy(
    "https://patriotronix-site.49s9tsx44g.workers.dev/meridian",
    "patriotronix-site.49s9tsx44g.workers.dev",
  );

  assert.notEqual(response.status, 301);
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
});
