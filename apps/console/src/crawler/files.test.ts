import { describe, expect, it } from "vitest";
import { CONSOLE_ROUTES, PUBLIC_ORIGIN, robotsTxt, sitemapPaths, sitemapXml } from "./files";

describe("robotsTxt", () => {
  it("allows the console screens and refuses the control plane and the checkout", () => {
    const robots = robotsTxt();
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Disallow: /awall/");
    expect(robots).toContain("Disallow: /pay/");
    for (const route of CONSOLE_ROUTES) expect(robots).not.toContain(`Disallow: ${route}`);
  });

  it("points at the sitemap on the public origin", () => {
    expect(robotsTxt()).toContain(`Sitemap: ${PUBLIC_ORIGIN}/sitemap.xml`);
    expect(robotsTxt("https://example.test")).toContain("Sitemap: https://example.test/sitemap.xml");
  });
});

describe("sitemapXml", () => {
  it("lists the public pages and the ten console screens as absolute URLs", () => {
    const sitemap = sitemapXml();
    expect(CONSOLE_ROUTES).toHaveLength(10);
    expect(sitemapPaths()).toHaveLength(13);
    for (const path of sitemapPaths()) {
      expect(sitemap).toContain(`<loc>${PUBLIC_ORIGIN}${path}</loc>`);
    }
  });

  it("is a single urlset with one url per path", () => {
    const sitemap = sitemapXml();
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(sitemap.match(/<url>/g)).toHaveLength(sitemapPaths().length);
    expect(sitemap.trimEnd().endsWith("</urlset>")).toBe(true);
  });
});
