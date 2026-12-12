/**
 * The public shape of the site in one place: the origin, the repository and
 * the console screens.
 *
 * Three things read this file — the console's own navigation, and the build,
 * which writes `sitemap.xml` and `llms.txt` from it (see `vite.config.ts`).
 * A screen added here is announced to a crawler by the same edit, instead of
 * being forgotten in one of the three.
 *
 * Imported by `vite.config.ts`, so it must stay free of React, of the DOM and
 * of anything that reads `import.meta.env`.
 */

/** Origin the public playground answers on. A sitemap needs absolute URLs. */
export const PUBLIC_ORIGIN = "https://awall.yield2pay.com";

export const REPO_URL = "https://github.com/veetin/awall-x402";

/** The console screens, in the order the sidebar lists them. The path is `/<id>`. */
export const CONSOLE_SCREENS = [
  "live",
  "flow",
  "requests",
  "revenue",
  "identities",
  "payments",
  "policy",
  "wallet",
  "health",
  "tutorial",
] as const;

export type ScreenId = (typeof CONSOLE_SCREENS)[number];

/** How a page is announced in `llms.txt`: the title a reader sees, and what it holds. */
export type PageInfo = { title: string; summary: string };

/**
 * One line per screen, in pt-BR, which is the language the site serves by
 * default. These are the descriptions `llms.txt` publishes, so they describe
 * what the screen reads, not how it looks. The titles match the sidebar
 * labels in `i18n.ts`.
 */
export const SCREEN_INFO: Record<ScreenId, PageInfo> = {
  live: {
    title: "Ao vivo",
    summary: "fluxo de requisições em tempo real por SSE, uma linha por decisão; não reenvia histórico",
  },
  flow: { title: "Fluxo", summary: "a trilha de uma offer, do 402 ao crédito liquidado" },
  requests: {
    title: "Requisições",
    summary: "histórico de requisições lido do banco, com decisão, custo em créditos e latência",
  },
  revenue: {
    title: "Receita",
    summary: "receita por trilho e agregado de consumo por identidade, rota e hora",
  },
  identities: {
    title: "Identidades",
    summary: "saldo de créditos, índice de abuso e multiplicador de preço por cliente",
  },
  payments: {
    title: "Pagamentos",
    summary: "offers emitidas e liquidações, com a chave de idempotência de cada pagamento",
  },
  policy: {
    title: "Política",
    summary: "a política em vigor (awall.yaml): cotas, custo por rota e preço do pacote",
  },
  wallet: {
    title: "Carteira",
    summary: "carteira descartável de testnet do playground, com endereço e saldo em XLM",
  },
  health: { title: "Saúde", summary: "estado do gateway, da origin e das dependências" },
  tutorial: {
    title: "Tutorial",
    summary: "o passo a passo do playground e o prompt pronto para um agente",
  },
};

/** Pages outside the console, in the order a reader meets them. */
export const SITE_PAGES: readonly (PageInfo & { path: string })[] = [
  {
    path: "/",
    title: "AWall",
    summary: "a tese em uma página: por que o 429 virou preço, com simulação do 402",
  },
  {
    path: "/documentacao/",
    title: "Documentação técnica",
    summary: "protocolo x402, os dois trilhos, arquitetura, preço e quickstart",
  },
  {
    path: "/login",
    title: "Entrar no console",
    summary: "no playground a credencial é pública e o controle é só de leitura",
  },
];
