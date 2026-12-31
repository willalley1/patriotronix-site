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

test("the store host root rewrites to the store grid", () => {
  const response = callProxy("https://store.patriotronix.com/", "store.patriotronix.com");

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("x-middleware-rewrite"),
    "https://store.patriotronix.com/store",
  );
  assert.equal(response.headers.get("x-robots-tag"), null);
});

test("the store host rewrites department and collection paths onto /store", () => {
  const response = callProxy(
    "https://store.patriotronix.com/electronics/dev-boards?page=2",
    "store.patriotronix.com",
  );

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("x-middleware-rewrite"),
    "https://store.patriotronix.com/store/electronics/dev-boards?page=2",
  );
});

test("the store host keeps /store paths, /cart, /search and /products", () => {
  const cases: Array<[string, string]> = [
    ["/store/electronics", "/store/electronics"],
    ["/cart", "/store/cart"],
    ["/search", "/store/search"],
    ["/products/widget", "/store/products/widget"],
  ];
  for (const [path, expected] of cases) {
    const response = callProxy(`https://store.patriotronix.com${path}`, "store.patriotronix.com");
    assert.equal(response.status, 200, path);
    assert.equal(
      response.headers.get("x-middleware-rewrite"),
      `https://store.patriotronix.com${expected}`,
      path,
    );
  }
});

test("the store host treats a department handle like /software as store, not marketing", () => {
  const response = callProxy("https://store.patriotronix.com/software", "store.patriotronix.com");

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("x-middleware-rewrite"),
    "https://store.patriotronix.com/store/software",
  );
});

test("the store host serves its sitemap and robots without rewriting", () => {
  for (const path of ["/sitemap.xml", "/robots.txt", "/icon.svg"]) {
    const response = callProxy(`https://store.patriotronix.com${path}`, "store.patriotronix.com");
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("x-middleware-next"), "1", path);
    assert.equal(response.headers.get("x-middleware-rewrite"), null, path);
  }
});

test("the apex 301s /store paths to the store host without the prefix", () => {
  const cart = callProxy("https://patriotronix.com/store/cart?undo=1", "patriotronix.com");
  assert.equal(cart.status, 301);
  assert.equal(cart.headers.get("location"), "https://store.patriotronix.com/cart?undo=1");

  const root = callProxy("https://patriotronix.com/store", "patriotronix.com");
  assert.equal(root.status, 301);
  assert.equal(root.headers.get("location"), "https://store.patriotronix.com/");
});

test("the store host passes /api/* routes through without rewriting", () => {
  const response = callProxy(
    "https://store.patriotronix.com/api/store/search?q=esp32",
    "store.patriotronix.com",
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-middleware-next"), "1");
  assert.equal(response.headers.get("x-middleware-rewrite"), null);
  assert.equal(response.headers.get("x-robots-tag"), null);
});

test("the apex 301s /blog paths to the blog host without the prefix", () => {
  const index = callProxy("https://patriotronix.com/blog", "patriotronix.com");
  assert.equal(index.status, 301);
  assert.equal(index.headers.get("location"), "https://blog.patriotronix.com/");

  const post = callProxy(
    "https://patriotronix.com/blog/agent-shift-architecture-lanes",
    "patriotronix.com",
  );
  assert.equal(post.status, 301);
  assert.equal(
    post.headers.get("location"),
    "https://blog.patriotronix.com/agent-shift-architecture-lanes",
  );
});

test("the blog host rewrites the index, posts and RSS onto /blog", () => {
  const index = callProxy("https://blog.patriotronix.com/", "blog.patriotronix.com");
  assert.equal(index.status, 200);
  assert.equal(index.headers.get("x-middleware-rewrite"), "https://blog.patriotronix.com/blog");
  assert.equal(index.headers.get("x-robots-tag"), null);

  const post = callProxy(
    "https://blog.patriotronix.com/agent-shift-architecture-lanes",
    "blog.patriotronix.com",
  );
  assert.equal(
    post.headers.get("x-middleware-rewrite"),
    "https://blog.patriotronix.com/blog/agent-shift-architecture-lanes",
  );

  const rss = callProxy("https://blog.patriotronix.com/rss.xml", "blog.patriotronix.com");
  assert.equal(rss.headers.get("x-middleware-rewrite"), "https://blog.patriotronix.com/blog/rss.xml");
});

test("the store host keeps admin and marketing on the apex", () => {
  const admin = callProxy(
    "https://store.patriotronix.com/admin/products",
    "store.patriotronix.com",
  );
  assert.equal(admin.status, 301);
  assert.equal(admin.headers.get("location"), "https://patriotronix.com/admin/products");
  assert.equal(admin.headers.get("x-robots-tag"), "noindex, nofollow");

  const legal = callProxy(
    "https://store.patriotronix.com/legal/privacy",
    "store.patriotronix.com",
  );
  assert.equal(legal.status, 301);
  assert.equal(legal.headers.get("location"), "https://patriotronix.com/legal/privacy");
  assert.equal(legal.headers.get("x-robots-tag"), "noindex, nofollow");

  const meridian = callProxy("https://store.patriotronix.com/meridian", "store.patriotronix.com");
  assert.equal(meridian.status, 301);
  assert.equal(meridian.headers.get("location"), "https://patriotronix.com/meridian");
  assert.equal(meridian.headers.get("x-robots-tag"), "noindex, nofollow");

  const about = callProxy("https://store.patriotronix.com/about", "store.patriotronix.com");
  assert.equal(about.status, 301);
  assert.equal(about.headers.get("location"), "https://patriotronix.com/about");
  assert.equal(about.headers.get("x-robots-tag"), "noindex, nofollow");

  const mission = callProxy("https://store.patriotronix.com/mission", "store.patriotronix.com");
  assert.equal(mission.status, 301);
  assert.equal(mission.headers.get("location"), "https://patriotronix.com/mission");
});
