/**
 * The files a crawler asks for before it asks for a page: `robots.txt` and
 * `sitemap.xml`. They are generated at build time, emitted into the console
 * bundle by the `crawlerFiles` plugin in `vite.config.ts`, and served by
 * `deploy/site.caddy` (and by the filesystem handler on Vercel) ahead of the
 * catch-all that proxies to the gateway. Without the generation step the two
 * files would carry a hand-written copy of the route list and age on their
 * own.
 *
 * Every function here is pure and returns the file as text, so the plugin
 * only has to write bytes and the tests only have to read strings.
 */

/** Public origin of the playground, and the default every generated link uses. */
export const PUBLIC_ORIGIN = "https://awall.yield2pay.com";

/**
 * Client-side routes of the operator console, in the order the sidebar lists
 * them. Same list as `TABS` in `src/App.tsx` and as the `@console` matcher in
 * `deploy/site.caddy`: a route added there belongs here too, or the crawler
 * never hears about the screen.
 */
export const CONSOLE_ROUTES = [
  "/live",
  "/flow",
  "/requests",
  "/revenue",
  "/identities",
  "/payments",
  "/policy",
  "/wallet",
  "/health",
  "/tutorial",
] as const;

/** Public pages that are not console screens: the landing, the docs, the sign-in. */
export const PUBLIC_PAGES = ["/", "/documentacao/", "/login"] as const;

/** Every path the sitemap announces, public pages first. */
export function sitemapPaths(): string[] {
  return [...PUBLIC_PAGES, ...CONSOLE_ROUTES];
}

/**
 * `robots.txt`: everything is open except the control plane and the checkout.
 *
 * The console screens are deliberately allowed — the point of the public
 * playground is that a crawler, and the person reading what it found, reach
 * them. `/awall/` is the control plane (nothing there is a page) and `/pay/`
 * is one checkout per offer, a URL that is useless once the offer is gone.
 *
 * @param origin - Public origin, without a trailing slash.
 */
export function robotsTxt(origin: string = PUBLIC_ORIGIN): string {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /awall/",
    "Disallow: /pay/",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

/**
 * `sitemap.xml` with one `<url>` per path from `sitemapPaths`.
 *
 * No `lastmod`, no `priority`: a date that is not maintained is worse than no
 * date, and crawlers ignore `priority`.
 *
 * @param origin - Public origin, without a trailing slash.
 */
export function sitemapXml(origin: string = PUBLIC_ORIGIN): string {
  const urls = sitemapPaths()
    .map((path) => `  <url>\n    <loc>${origin}${path}</loc>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
