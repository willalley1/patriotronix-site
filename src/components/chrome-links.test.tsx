import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { mainSiteUrl } from "@/lib/site";

import { Footer } from "./Footer";
import { Header } from "./Header";

vi.mock("next/navigation", () => ({ usePathname: () => "/store" }));

describe("shared links on the store host", () => {
  it("names the apex only where the store host reads the path differently", () => {
    expect(mainSiteUrl("/software")).toBe("https://patriotronix.com/software");
    expect(mainSiteUrl("/blog")).toBe("https://blog.patriotronix.com/");
    expect(mainSiteUrl("/#waitlist")).toBe("https://patriotronix.com/#waitlist");
    for (const path of ["/", "/store", "/store/software", "/meridian", "/about"]) {
      expect(mainSiteUrl(path)).toBe(path);
    }
  });

  it.each([
    ["header", <Header key="h" waitlistEnabled />],
    ["footer", <Footer key="f" />],
  ])("the %s has no ambiguous relative link", (_name, element) => {
    const html = renderToStaticMarkup(element);
    expect(html).toContain('href="https://patriotronix.com/software"');
    expect(html).toContain('href="https://blog.patriotronix.com/"');
    expect(html).toContain('href="https://patriotronix.com/#waitlist"');
    expect(html).not.toContain('href="/software"');
    expect(html).not.toContain('href="/#waitlist"');
  });
});
