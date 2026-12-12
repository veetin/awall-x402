/**
 * `llms.txt` and `llms-full.txt`: the index and the full text an answer engine
 * reads instead of rendering the pages.
 *
 * Both are generated at build time from the pages themselves — the landing
 * markup (`landing.html`) and the documentation copy (`apps/landing/src/i18n.ts`)
 * — so neither file can drift from what the site says. The format is the one
 * llmstxt.org describes: an `H1`, a blockquote summary and, under each section
 * heading, `- [title](url): description` lines.
 */

import type { Copy } from "../../../landing/src/i18n";
import { CONSOLE_ROUTES, PUBLIC_ORIGIN } from "./files";

/** Repository the site links to. Same value as `REPO_URL` in the docs app. */
export const REPO_URL = "https://github.com/veetin/awall-x402";

/** One line of an `llms.txt` section. */
export type LlmsLink = { title: string; path: string; description: string };

/** Anchors of the documentation page, in the order its own index lists them. */
const DOCS_ANCHORS: LlmsLink[] = [
  { title: "Os dois trilhos", path: "/documentacao/#rails", description: "O scheme exact na Stellar e o scheme pix, lado a lado no mesmo 402." },
  { title: "Arquitetura", path: "/documentacao/#architecture", description: "Os estágios do gateway, de política a liquidação, e o pacote responsável por cada um." },
  { title: "Preço e abuso", path: "/documentacao/#pricing", description: "Como o custo em créditos sai da política e como o escore de abuso multiplica o preço." },
  { title: "Começar", path: "/documentacao/#quickstart", description: "Subir o gateway e exercitar o 402 por HTTP." },
  { title: "Playground", path: "/documentacao/#playground", description: "O deploy público: rotas, carteira de testnet e o prompt do agente avaliador." },
];

/** The console screens, with what each one shows. */
const CONSOLE_SCREENS: Record<(typeof CONSOLE_ROUTES)[number], { title: string; description: string }> = {
  "/live": { title: "Ao vivo", description: "Requisições e pagamentos chegando em tempo real, pela stream do gateway." },
  "/flow": { title: "Fluxo", description: "A trilha de uma identidade: cota, 402, offer, pagamento e estorno." },
  "/requests": { title: "Requisições", description: "Histórico de requisições, com rota, decisão e custo em créditos." },
  "/revenue": { title: "Receita", description: "O que foi pago, por trilho e por período." },
  "/identities": { title: "Identidades", description: "Quem consome a API, com saldo de créditos e escore de abuso." },
  "/payments": { title: "Pagamentos", description: "Pagamentos liquidados, com hash da transação ou id da cobrança Pix." },
  "/policy": { title: "Política", description: "A política em vigor: origin, rotas, custo e cota gratuita de cada uma." },
  "/wallet": { title: "Carteira", description: "Carteira descartável de testnet para pagar uma offer do playground." },
  "/health": { title: "Saúde", description: "Estado do gateway, da origin e da política carregada." },
  "/tutorial": { title: "Tutorial", description: "O passo a passo das telas, para quem abre o console pela primeira vez." },
};

function linkLines(links: LlmsLink[], origin: string): string {
  return links.map((link) => `- [${link.title}](${origin}${link.path}): ${link.description}`).join("\n");
}

/**
 * The `llms.txt` index.
 *
 * @param origin - Public origin, without a trailing slash.
 */
export function llmsTxt(origin: string = PUBLIC_ORIGIN): string {
  const product: LlmsLink[] = [
    {
      title: "AWall — a landing",
      path: "/",
      description: "O que o gateway faz, para quem é, e a simulação do 402 na própria página.",
    },
    {
      title: "Prompt do agente avaliador",
      path: "/agent.md",
      description: "Roteiro executável de ponta a ponta, em texto puro: da cota gratuita ao estorno.",
    },
    {
      title: "Texto completo da landing e da documentação",
      path: "/llms-full.txt",
      description: "Tudo o que as duas páginas dizem, em markdown corrido.",
    },
  ];
  const playground: LlmsLink[] = [
    {
      title: "Login do console",
      path: "/login",
      description: "Entrada do console público. A credencial é publicada no bundle e o controle é somente leitura: nenhuma escrita administrativa passa.",
    },
    ...CONSOLE_ROUTES.map((path) => ({
      title: CONSOLE_SCREENS[path].title,
      path,
      description: CONSOLE_SCREENS[path].description,
    })),
  ];
  return [
    "# AWall",
    "",
    "> Gateway reverse proxy que troca o `429 Too Many Requests` pelo `402 Payment Required` do protocolo x402: acima da cota gratuita o cliente recebe termos de pagamento legíveis por máquina, paga em USDC ou XLM na Stellar (agente autônomo) ou por Pix (pessoa no circuito), e o trabalho continua. Deploy público de avaliação em " + origin + ".",
    "",
    "## Produto",
    "",
    linkLines(product, origin),
    "",
    "## Protocolo e arquitetura",
    "",
    linkLines(
      [
        {
          title: "Documentação técnica",
          path: "/documentacao/",
          description: "Protocolo, arquitetura, preço, quickstart e playground numa página.",
        },
        ...DOCS_ANCHORS,
      ],
      origin,
    ),
    "",
    "## Playground",
    "",
    linkLines(playground, origin),
    "",
    "## Código",
    "",
    `- [veetin/awall-x402](${REPO_URL}): o repositório — gateway, console, pacotes de política, ledger, Pix e liquidação, e os documentos de desenho em docs/.`,
    "",
  ].join("\n");
}

const BLOCK = /<(h1|h2|h3|h4|p|li|pre)\b[^>]*>([\s\S]*?)<\/\1>/gi;
const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
};

function decode(text: string): string {
  return text.replace(/&[#a-z0-9]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? entity);
}

/** Drop the markup and the whitespace it carried, keeping the words. */
function textOf(html: string): string {
  return decode(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The readable text of a page's markup, as markdown.
 *
 * Decoration goes first (comments, scripts, styles, inline SVG, canvases),
 * then every heading, paragraph, list item and terminal block becomes one
 * markdown block. Buttons, navigation and the simulation controls are left
 * out by construction: only those six tags are read.
 *
 * @param html - The page's markup.
 */
export function htmlToMarkdown(html: string): string {
  const main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1] ?? html;
  const clean = main
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|svg|canvas)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(canvas|img|input)\b[^>]*\/?>/gi, " ");
  const blocks: string[] = [];
  for (const match of clean.matchAll(BLOCK)) {
    const tag = (match[1] ?? "").toLowerCase();
    const body = textOf(match[2] ?? "");
    if (body === "") continue;
    if (tag === "h1") blocks.push(`# ${body}`);
    else if (tag === "h2") blocks.push(`## ${body}`);
    else if (tag === "h3") blocks.push(`### ${body}`);
    else if (tag === "h4") blocks.push(`#### ${body}`);
    else if (tag === "li") blocks.push(`- ${body}`);
    else if (tag === "pre") blocks.push("```\n" + body + "\n```");
    else blocks.push(body);
  }
  return blocks.join("\n\n");
}

function section(title: string, lines: (string | undefined)[]): string {
  const body = lines.filter((line): line is string => line !== undefined && line.trim() !== "");
  return [`## ${title}`, "", ...body].join("\n");
}

function bullets(items: string[]): string {
  return items.map((item) => `- ${item}`).join("\n");
}

/**
 * The documentation page as markdown, walked from its copy object.
 *
 * The page renders this same object, so the file says what the page says in
 * the language it was built for.
 *
 * @param copy - One language's documentation copy.
 */
export function docsMarkdown(copy: Copy): string {
  const { hero, thesis, rails, architecture, abusePricing, quickstart, playground, footer } = copy;
  return [
    `# ${hero.title}`,
    "",
    hero.subtitle,
    "",
    bullets(hero.meta.map((item) => `${item.label}: ${item.value}`)),
    "",
    section(thesis.title, [
      thesis.subtitle,
      "",
      bullets(thesis.items.map((item) => `${item.title} — ${item.body}`)),
    ]),
    "",
    section(rails.title, [
      rails.subtitle,
      "",
      `### ${rails.m2m.title}`,
      "",
      rails.m2m.summary,
      "",
      bullets(rails.m2m.steps.map((step) => `${step.title} — ${step.detail}`)),
      "",
      bullets(rails.m2m.specs.map((spec) => `${spec.label}: ${spec.value}`)),
      "",
      `### ${rails.pix.title}`,
      "",
      rails.pix.summary,
      "",
      bullets(rails.pix.steps.map((step) => `${step.title} — ${step.detail}`)),
      "",
      bullets(rails.pix.specs.map((spec) => `${spec.label}: ${spec.value}`)),
      "",
      `### ${rails.full.title}`,
      "",
      rails.full.summary,
      "",
      bullets(rails.full.notes),
    ]),
    "",
    section(architecture.title, [
      architecture.subtitle,
      "",
      bullets([
        `${architecture.diagram.clientsTitle}: ${architecture.diagram.clients.join(", ")}`,
        `${architecture.diagram.gatewayTitle}: ${architecture.diagram.gatewaySteps.join(" → ")}`,
        `${architecture.diagram.backendsTitle}: ${architecture.diagram.backends.join(", ")}`,
      ]),
      "",
      bullets(architecture.stages.map((stage) => `${stage.name} (${stage.pkg}) — ${stage.desc}`)),
      "",
      architecture.yamlDesc,
      "",
      `### ${architecture.guaranteesTitle}`,
      "",
      bullets(architecture.guarantees.map((item) => `${item.rule} — ${item.detail}`)),
    ]),
    "",
    section(abusePricing.title, [
      abusePricing.subtitle,
      "",
      bullets(
        Object.values(abusePricing.signals).map((signal) => `${signal.label} — ${signal.desc}`),
      ),
      "",
      abusePricing.formulaNote,
      "",
      abusePricing.warmupNote,
    ]),
    "",
    section(quickstart.title, [
      quickstart.subtitle,
      "",
      quickstart.tabs
        .map((tab) => [`### ${tab.label}`, "", tab.desc, "", "```\n" + tab.cmd + "\n```"].join("\n"))
        .join("\n\n"),
    ]),
    "",
    section(playground.title, [
      playground.subtitle,
      "",
      `### ${playground.what.title}`,
      "",
      playground.what.body,
      "",
      bullets(playground.what.notes),
      "",
      `### ${playground.routesTitle}`,
      "",
      bullets(
        playground.routes.map((route) => `${route.route} — ${route.cost} — ${route.role}`),
      ),
      "",
      `### ${playground.wallet.title}`,
      "",
      playground.wallet.body,
      "",
      bullets(playground.wallet.notes),
      "",
      `### ${playground.agent.title}`,
      "",
      playground.agent.summary,
      "",
      bullets(playground.agent.steps.map((step) => `${step.title} — ${step.detail}`)),
      "",
      `### ${playground.agentPrompt.title}`,
      "",
      playground.agentPrompt.body,
      "",
      bullets(playground.panels.map((panel) => `${panel.title} — ${panel.body}`)),
      "",
      `${playground.callout.title}: ${playground.callout.body}`,
    ]),
    "",
    section("Repositório", [footer.summary, "", footer.meta, "", `- [${REPO_URL}](${REPO_URL})`]),
    "",
  ].join("\n");
}

/**
 * `llms-full.txt`: the landing and the documentation, one after the other.
 *
 * @param landingHtml - The landing markup, read from `landing.html` at build time.
 * @param docs - The documentation copy in the language the site serves by default.
 * @param origin - Public origin, without a trailing slash.
 */
export function llmsFullTxt(
  landingHtml: string,
  docs: Copy,
  origin: string = PUBLIC_ORIGIN,
): string {
  return [
    "# AWall — texto completo",
    "",
    `> Landing e documentação técnica de ${origin}, em markdown corrido. Gerado no build a partir das mesmas fontes que as páginas usam, em português, o idioma servido por padrão.`,
    "",
    `# Landing (${origin}/)`,
    "",
    htmlToMarkdown(landingHtml),
    "",
    `# Documentação técnica (${origin}/documentacao/)`,
    "",
    docsMarkdown(docs),
  ].join("\n");
}
