import { describe, expect, it } from "vitest";
import { COPY } from "../../../landing/src/i18n";
import { CONSOLE_ROUTES, PUBLIC_ORIGIN } from "./files";
import { docsMarkdown, htmlToMarkdown, llmsFullTxt, llmsTxt, REPO_URL } from "./llms";

describe("llmsTxt", () => {
  const llms = llmsTxt();

  it("opens with the H1 and a blockquote summary", () => {
    const lines = llms.split("\n");
    expect(lines[0]).toBe("# AWall");
    expect(lines[2]?.startsWith("> ")).toBe(true);
  });

  it("carries the four sections", () => {
    for (const heading of ["## Produto", "## Protocolo e arquitetura", "## Playground", "## Código"]) {
      expect(llms).toContain(heading);
    }
  });

  it("links every console screen as an absolute URL", () => {
    for (const route of CONSOLE_ROUTES) expect(llms).toContain(`](${PUBLIC_ORIGIN}${route}):`);
    expect(llms).toContain(`](${PUBLIC_ORIGIN}/login):`);
  });

  it("says the playground credential is public and read-only", () => {
    const login = llms.split("\n").find((line) => line.includes("/login"));
    expect(login).toMatch(/publicada/);
    expect(login).toMatch(/somente leitura/);
  });

  it("links the agent prompt, the full text and the repository", () => {
    expect(llms).toContain(`](${PUBLIC_ORIGIN}/agent.md):`);
    expect(llms).toContain(`](${PUBLIC_ORIGIN}/llms-full.txt):`);
    expect(llms).toContain(REPO_URL);
  });

  it("only writes links on the origin it was given", () => {
    expect(llmsTxt("https://example.test")).not.toContain(PUBLIC_ORIGIN);
  });
});

describe("htmlToMarkdown", () => {
  it("keeps headings, paragraphs, items and terminals, and drops decoration", () => {
    const markdown = htmlToMarkdown(
      `<body><nav><a href="#">skip</a></nav><main>
        <!-- comment -->
        <canvas class="bg-dust"></canvas>
        <h1>O muro</h1>
        <p>Resposta <code>402</code> acima da cota.</p>
        <ul><li>Stellar</li><li>Pix</li></ul>
        <pre>GET /v1/search</pre>
        <button>enviar</button>
        <svg><path d="M0 0"/></svg>
      </main></body>`,
    );
    expect(markdown).toContain("# O muro");
    expect(markdown).toContain("Resposta 402 acima da cota.");
    expect(markdown).toContain("- Stellar");
    expect(markdown).toContain("```\nGET /v1/search\n```");
    expect(markdown).not.toContain("enviar");
    expect(markdown).not.toContain("skip");
    expect(markdown).not.toContain("<");
  });

  it("decodes the entities the markup escapes", () => {
    expect(htmlToMarkdown("<p>429 &amp; 402 &lt;b&gt;</p>")).toBe("429 & 402 <b>");
  });
});

describe("docsMarkdown", () => {
  it("renders the documentation copy as headings and text", () => {
    const markdown = docsMarkdown(COPY.pt);
    expect(markdown.startsWith(`# ${COPY.pt.hero.title}`)).toBe(true);
    expect(markdown).toContain(`## ${COPY.pt.rails.title}`);
    expect(markdown).toContain(`## ${COPY.pt.architecture.title}`);
    expect(markdown).toContain(`## ${COPY.pt.playground.title}`);
    expect(markdown).toContain(COPY.pt.playground.callout.body);
    expect(markdown).not.toContain("undefined");
  });
});

describe("llmsFullTxt", () => {
  it("joins the landing and the documentation under their own headings", () => {
    const full = llmsFullTxt("<main><h1>Muro</h1><p>Corpo.</p></main>", COPY.pt);
    expect(full).toContain(`# Landing (${PUBLIC_ORIGIN}/)`);
    expect(full).toContain("# Muro");
    expect(full).toContain(`# Documentação técnica (${PUBLIC_ORIGIN}/documentacao/)`);
    expect(full).toContain(COPY.pt.hero.subtitle);
  });
});
