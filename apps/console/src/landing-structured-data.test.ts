import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The landing ships its structured data as static JSON-LD: a crawler has to
 * read it without running the page. That duplicates the FAQ copy, so this test
 * keeps the FAQPage entries and the `#faq` section from drifting apart.
 */
const html = readFileSync(fileURLToPath(new URL("../landing.html", import.meta.url)), "utf8");

function stripTags(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

function jsonLd(type: string): Record<string, unknown> {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const parsed = blocks.map((block) => JSON.parse(block[1] ?? "{}") as Record<string, unknown>);
  const found = parsed.find((entry) => entry["@type"] === type);
  expect(found, `no JSON-LD block of type ${type}`).toBeDefined();
  return found as Record<string, unknown>;
}

describe("landing structured data", () => {
  it("declares the canonical URL and the social cards", () => {
    expect(html).toContain('<link rel="canonical" href="https://awall.yield2pay.com/">');
    for (const property of ["og:title", "og:description", "og:url", "og:image", "og:type"]) {
      expect(html, `missing ${property}`).toContain(`<meta property="${property}"`);
    }
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
  });

  it("describes the application", () => {
    const app = jsonLd("SoftwareApplication");
    expect(app.name).toBe("AWall");
    expect(app.url).toBe("https://awall.yield2pay.com/");
    expect(app.codeRepository).toBe("https://github.com/veetin/awall-x402");
  });

  it("marks every question of the FAQ section, with the copy the page shows", () => {
    const section = /<div class="faq-list[^"]*" data-faq>([\s\S]*?)<\/div>\s*<\/div>\s*<\/section>/.exec(html);
    expect(section).not.toBeNull();
    const onPage = [...(section?.[1] ?? "").matchAll(/<h3 data-i18n="faq\.q\d+">([\s\S]*?)<\/h3><p data-i18n="faq\.a\d+">([\s\S]*?)<\/p>/g)]
      .map(([, question, answer]) => ({ question: stripTags(question ?? ""), answer: stripTags(answer ?? "") }));
    expect(onPage.length).toBeGreaterThan(0);

    const faq = jsonLd("FAQPage");
    const marked = (faq.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>).map((entry) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    }));
    expect(marked).toEqual(onPage);
  });
});
