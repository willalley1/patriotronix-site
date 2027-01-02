import { describe, expect, it } from "vitest";
import { metricoolHashForHost } from "./blog-metricool";

const hash = "0123456789abcdef0123456789abcdef";
describe("blog-only Metricool activation", () => {
  it("activates only on the canonical blog host with a valid public tracker identifier", () => {
    expect(metricoolHashForHost("blog.patriotronix.com", hash)).toBe(hash);
    for (const host of ["patriotronix.com", "www.patriotronix.com", "store.patriotronix.com", "localhost", "patriotronix-site.workers.dev", "blog.patriotronix.com.example.net"]) {
      expect(metricoolHashForHost(host, hash)).toBeNull();
    }
  });
  it("fails closed for missing or invalid build settings", () => {
    for (const value of [undefined, "", "<invalid>", "a".repeat(33)]) {
      expect(metricoolHashForHost("blog.patriotronix.com", value)).toBeNull();
    }
  });
});
