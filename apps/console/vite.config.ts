import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { AGENT_PROMPT_EN, AGENT_PROMPT_PT } from "./src/agentPrompt";
import { CONSOLE_SCREENS, PUBLIC_ORIGIN, REPO_URL, SCREEN_INFO, SITE_PAGES } from "./src/site";

/**
 * Gateway to proxy the control plane to. `AWALL_URL` overrides it.
 *
 * The console reaches `/awall` on its own origin and this server forwards it.
 * That is what lets the session cookie be `SameSite=Strict` in development:
 * the browser sees one site, not a console on 4179 calling a gateway on 8402.
 */
const gateway = process.env["AWALL_URL"] ?? "http://127.0.0.1:8402";

/**
 * The technical documentation is its own app (`apps/landing`). In production
 * its build is copied to `dist/documentacao`; in development this server
 * forwards `/documentacao` to its dev server so both live under one origin.
 */
const docs = { target: "http://127.0.0.1:4180", ws: true };

/** Path prefix of the operator console in development only. */
const CONSOLE_BASE = "/console";

/**
 * A directory named without its trailing slash (`/documentacao`, `/console`)
 * gets a bare 404 from the static servers. Redirect it to the slash form.
 * Registered as a pre-middleware, so it runs before the dev proxy.
 */
function trailingSlashRedirects(): Plugin {
  const dirs = new Set(["/documentacao", CONSOLE_BASE]);
  const redirect = (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const path = req.url?.split("?")[0];
    if (path !== undefined && dirs.has(path)) {
      const query = (req.url ?? "").slice(path.length);
      res.statusCode = 302;
      res.setHeader("Location", `${path}/${query}`);
      res.end();
      return;
    }
    next();
  };
  return {
    name: "trailing-slash-redirects",
    configureServer(server) {
      server.middlewares.use(redirect);
    },
    configurePreviewServer(server) {
      server.middlewares.use(redirect);
    },
  };
}

/**
 * In development the landing is the front door: `/` and `/landing` serve the
 * landing page, and the operator console lives under `/console/`. The build
 * and `vite preview` keep the console at the root, which is how the Docker
 * stack and Caddy serve it.
 *
 * Root-level files that public pages link to (the logo assets) are mapped
 * the same way, because Vite serves `public/` only under `base` in
 * development.
 */
function landingAtRoot(): Plugin {
  const landing = new Set(["/", "/landing"]);
  const rootFiles = new Set(["/favicon.svg", "/logo-icon.png", "/logo.png"]);
  return {
    name: "landing-at-root",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, _res: ServerResponse, next: () => void) => {
        const [path = "/", query = ""] = (req.url ?? "/").split(/(?=\?)/);
        if (landing.has(path)) req.url = `${CONSOLE_BASE}/landing.html${query}`;
        else if (rootFiles.has(path)) req.url = `${CONSOLE_BASE}${path}${query}`;
        next();
      });
    },
  };
}

/**
 * The files a crawler and an LLM ask for by name, written from the same
 * sources the site is built from: `src/site.ts` for the page list and the
 * repository's own markdown for the long form. Generated instead of committed
 * so they cannot drift from the screens that exist.
 *
 * `robots.txt` is not here: it has no list to keep in sync and stays a plain
 * file in `public/`.
 */
function crawlerFiles(): Plugin {
  const repoRoot = new URL("../../", import.meta.url);
  /** Read in this order; the result is one markdown document. */
  const longForm = [
    "README.md",
    "docs/01-visao-produto.md",
    "docs/02-arquitetura.md",
    "docs/03-protocolo.md",
    "docs/04-modelo-dados.md",
    "docs/07-producao.md",
    "docs/08-dashboard.md",
    "docs/09-guia-avaliador.md",
    "specs/scheme_pix.md",
  ];

  const url = (path: string): string => `${PUBLIC_ORIGIN}${path}`;

  const sitemap = (): string => {
    const paths = [...SITE_PAGES.map((page) => page.path), ...CONSOLE_SCREENS.map((id) => `/${id}`)];
    const entries = paths.map((path) => `  <url><loc>${url(path)}</loc></url>`).join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Written at build time from apps/console/src/site.ts. No lastmod: a
     hand-written date would be a number nobody measured. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
  };

  const line = (title: string, path: string, summary: string): string =>
    `- [${title}](${url(path)}): ${summary}`;

  const llms = (): string => {
    const pages = SITE_PAGES.map((page) => line(page.title, page.path, page.summary));
    const screens = CONSOLE_SCREENS.map((id) =>
      line(SCREEN_INFO[id].title, `/${id}`, SCREEN_INFO[id].summary),
    );
    return `# AWall

> Gateway reverse proxy que responde \`402 Payment Required\`, com termos de
> pagamento legíveis por máquina do protocolo x402, onde uma API comum
> responderia \`429 Too Many Requests\`. Acima da cota gratuita o cliente recebe
> os termos, paga e continua. Dois trilhos no mesmo 402: \`exact\` em rede
> cripto (hoje Stellar testnet, agente autônomo) e um scheme \`pix\` próprio
> (agente assistido, humano no circuito).

As páginas são servidas em pt-BR por padrão; o seletor PT/EN da barra de cima
troca o idioma da landing, da documentação e do console.

## Produto

${pages[0]}

## Protocolo e arquitetura

${pages[1]}

## Playground

A credencial do playground é pública e o plano de controle responde só
leitura: o console mostra \`READ-ONLY CONTROL\` na barra lateral. Link direto
para qualquer tela abre a tela, sem passar pelo login.

${pages[2]}
${screens.join("\n")}

## Agentes

${line("agent.md", "/agent.md", "roteiro executável de avaliação do playground: o checklist de 10 passos que leva um agente da cota gratuita ao estorno, em pt-BR e inglês")}

## Código

- [Repositório no GitHub](${REPO_URL}): a política de exemplo, os pacotes do gateway e os documentos de desenho em \`docs/\`
${line("Documentação completa em markdown", "/llms-full.txt", "README, arquitetura, protocolo, modelo de dados, guia do avaliador e a especificação do scheme pix, em um arquivo")}
`;
  };

  const llmsFull = (): string => {
    const head = `# AWall, documentação completa

Gerado no build a partir do repositório (${REPO_URL}): o README, os documentos
de desenho em \`docs/\` e a especificação do scheme \`pix\` em \`specs/\`, na
ordem abaixo. Os números deste material vêm de execução real; o que é exemplo
está marcado como exemplo.

`;
    const parts = longForm.map((file) => {
      const body = readFileSync(new URL(file, repoRoot), "utf8").trimEnd();
      return `<!-- ${file} -->\n\n${body}\n`;
    });
    return `${head}${parts.join("\n---\n\n")}`;
  };

  /**
   * `/agent.md` is the front door for an agent that reaches the domain: the
   * Caminho 3 evaluation runbook, as plain text. Emitted from
   * `agentPrompt.ts` — the copy the tutorial tab and this file share — so it
   * cannot drift from the prompt a reader pastes.
   */
  const agentMd = (): string => `# AWall — instruções para agentes

A porta de entrada de um agente no playground do AWall: o roteiro
executável de avaliação (o Caminho 3 de \`docs/09-guia-avaliador.md\`) em
texto puro, da cota gratuita ao estorno. A URL base pública é
${PUBLIC_ORIGIN} — ela aparece como BASE no roteiro abaixo.

A versão em português vem primeiro; a mesma lista em inglês fecha o
arquivo.

## Português

${AGENT_PROMPT_PT}

---

## English

The same evaluation runbook, in English.

${AGENT_PROMPT_EN}
`;

  return {
    name: "awall-crawler-files",
    apply: "build",
    generateBundle() {
      for (const [fileName, source] of [
        ["sitemap.xml", sitemap()],
        ["llms.txt", llms()],
        ["llms-full.txt", llmsFull()],
        ["agent.md", agentMd()],
      ] as const) {
        this.emitFile({ type: "asset", fileName, source });
      }
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === "serve" && !isPreview ? `${CONSOLE_BASE}/` : "/",
  plugins: [react(), trailingSlashRedirects(), landingAtRoot(), crawlerFiles()],
  build: {
    rollupOptions: {
      input: {
        console: fileURLToPath(new URL("./index.html", import.meta.url)),
        landing: fileURLToPath(new URL("./landing.html", import.meta.url)),
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 4179,
    strictPort: true,
    proxy: { "/awall": gateway, "/documentacao": docs },
  },
  preview: { host: "0.0.0.0", port: 4179, strictPort: true, proxy: { "/awall": gateway } },
}));
