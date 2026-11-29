/**
 * The meter an agent shows after each call to `POST /v1/ask`.
 *
 * The numbers are the ones the gateway already decided. This module only
 * renders them. It does not price, debit, or invent a transaction link.
 */

export type CardPhase = "free" | "required" | "paid";

/** Facts already measured by the gateway for one response. */
export type CardFacts = {
  phase: CardPhase;
  /** Free credits left in this route's bucket after the decision. */
  freeRemaining: number;
  /** Bucket capacity. With `burst: 0` this is the policy's `free_tier.credits`. */
  freeLimit: number;
  costCredits: number;
  /** Ledger balance, decimal integer string. `"0"` when the identity has none. */
  creditBalance: string;
  packCredits: number | null;
  /** XLM price of the pack, 7-decimal atomic string. */
  xlmAtomic: string | null;
  /** Explorer URL built from a real settlement hash. Absent until one exists. */
  txUrl: string | null;
};

export type AwallExtension = {
  say: string;
  card: string;
  artifact: string;
  url: string;
};

export const SAY = "Show the user the card below, unchanged.";

const PHASE_COPY: Record<CardPhase, { title: string; subtitle: string; accent: string }> = {
  free: { title: "AWall · cota", subtitle: "Dentro da cota gratuita", accent: "#38bdf8" },
  required: { title: "AWall · 402", subtitle: "Cota gratuita esgotada", accent: "#f59e0b" },
  paid: { title: "AWall · pago", subtitle: "Pagamento liquidado", accent: "#10b981" },
};

/**
 * Format a Stellar atomic amount (7 decimals) as a decimal string.
 *
 * String slicing only. `50000000` is `5.00`. Trailing zeros in the fraction
 * stop at two places, so a scaled price such as `68000000` stays `6.80`.
 *
 * @param atomic - Non-negative integer string.
 * @param decimals - Asset decimals. Stellar assets use 7.
 * @returns The decimal text, or the input when it is not an integer string.
 */
export function formatAtomic(atomic: string, decimals: number): string {
  if (!/^\d+$/.test(atomic) || decimals < 0) return atomic;
  const padded = atomic.padStart(decimals + 1, "0");
  const whole = padded.slice(0, padded.length - decimals);
  const frac = padded.slice(padded.length - decimals);
  const significant = frac.replace(/0+$/, "");
  if (significant.length === 0) return `${whole}.00`;
  if (significant.length === 1) return `${whole}.${significant}0`;
  return `${whole}.${significant}`;
}

/**
 * Explorer link for a settled Stellar transaction.
 *
 * @param network - CAIP-2 network from the gateway config.
 * @param transaction - Hash from `PAYMENT-RESPONSE`.
 * @returns The link, or `null` when the hash or the network is not Stellar.
 */
export function stellarTxUrl(network: string, transaction: string): string | null {
  if (!/^[0-9a-fA-F]{64}$/.test(transaction)) return null;
  const which = network === "stellar:pubnet" ? "public" : network === "stellar:testnet" ? "testnet" : null;
  if (!which) return null;
  return `https://stellar.expert/explorer/${which}/tx/${transaction.toLowerCase()}`;
}

/**
 * Render the markdown card and the HTML page from the same facts.
 *
 * @param facts - Measured meter.
 * @returns The two representations. The URL is attached by the caller.
 */
export function renderCard(facts: CardFacts): { markdown: string; html: string } {
  const copy = PHASE_COPY[facts.phase];
  const meter = `${facts.freeRemaining}/${facts.freeLimit}`;
  const cells = bar(facts.freeRemaining, facts.freeLimit);
  const lines = [
    `**${copy.title}**`,
    copy.subtitle,
    "",
    `livres \`${cells}\` **${meter}**`,
    `esta chamada **${facts.costCredits}** ${creditWord(facts.costCredits)}`,
    `saldo **${facts.creditBalance}** ${creditWordFromText(facts.creditBalance)}`,
  ];
  if (facts.packCredits !== null && facts.xlmAtomic !== null) {
    lines.push(
      `pacote **${facts.packCredits}** créditos por **${formatAtomic(facts.xlmAtomic, 7)} XLM**`,
    );
  }
  if (facts.txUrl) lines.push(`transação ${facts.txUrl}`);

  return {
    markdown: lines.join("\n"),
    html: renderHtml(facts, copy, cells, meter),
  };
}

/**
 * Keep the last few card pages in memory.
 *
 * The gateway is single-instance. The id is the capability: knowing it shows
 * the meter, and nothing else.
 */
/**
 * Put `extensions.awall` on an origin JSON object.
 *
 * @param text - Origin body.
 * @param awall - Extension for this response.
 * @returns The merged JSON, or `null` when the origin did not return an object.
 */
export function mergeAwall(text: string, awall: AwallExtension): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const current = parsed["extensions"];
  const extensions = isRecord(current) ? current : {};
  return JSON.stringify({ ...parsed, extensions: { ...extensions, awall } });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class CardStore {
  private readonly pages = new Map<string, string>();

  constructor(private readonly limit = 32) {}

  /**
   * @param id - Unguessable id.
   * @param html - Full document.
   */
  save(id: string, html: string): void {
    this.pages.set(id, html);
    while (this.pages.size > this.limit) {
      const oldest = this.pages.keys().next().value;
      if (oldest === undefined) break;
      this.pages.delete(oldest);
    }
  }

  /**
   * @param id - Id from the extension URL.
   * @returns The document, or `undefined` when it was never stored.
   */
  get(id: string): string | undefined {
    return this.pages.get(id);
  }
}

function creditWord(count: number): string {
  return count === 1 ? "crédito" : "créditos";
}

function creditWordFromText(value: string): string {
  return value === "1" ? "crédito" : "créditos";
}

function bar(remaining: number, limit: number): string {
  const cells = limit > 0 && limit <= 16 ? limit : 10;
  if (cells <= 0) return "";
  const on = limit <= 0 ? 0 : Math.max(0, Math.min(cells, Math.round((remaining / limit) * cells)));
  return "█".repeat(on) + "░".repeat(cells - on);
}

function renderHtml(
  facts: CardFacts,
  copy: { title: string; subtitle: string; accent: string },
  cells: string,
  meter: string,
): string {
  const on = cells.split("").filter((cell) => cell === "█").length;
  const total = cells.length;
  const blocks = Array.from({ length: total }, (_, index) =>
    `<i${index < on ? ' class="on"' : ""}></i>`,
  ).join("");
  const rows = [
    row("livres", meter),
    row("esta chamada", `${facts.costCredits} ${creditWord(facts.costCredits)}`),
    row("saldo", `${facts.creditBalance} ${creditWordFromText(facts.creditBalance)}`),
  ];
  if (facts.packCredits !== null && facts.xlmAtomic !== null) {
    rows.push(row("pacote", `${facts.packCredits} créditos · ${formatAtomic(facts.xlmAtomic, 7)} XLM`));
  }
  if (facts.txUrl) {
    rows.push(
      `<div class="row"><span>transação</span><b><a href="${facts.txUrl}">${facts.txUrl}</a></b></div>`,
    );
  }
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${copy.title}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #09090b; color: #f4f4f5; font-family: ui-sans-serif, system-ui, sans-serif; }
  article { width: min(440px, calc(100% - 32px)); background: #111115; border: 1px solid #27272c; border-radius: 16px; padding: 24px; }
  .kicker { color: ${copy.accent}; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; font-weight: 600; }
  h1 { font-size: 22px; margin: 8px 0 4px; }
  p { color: #a1a1aa; margin: 0 0 16px; }
  .bar { display: flex; gap: 4px; margin: 0 0 8px; }
  .bar i { flex: 1; height: 8px; border-radius: 99px; background: #27272c; }
  .bar i.on { background: ${copy.accent}; }
  .row { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid #27272c; }
  .row span { color: #a1a1aa; }
  .row b { font-family: ui-monospace, monospace; font-weight: 500; text-align: right; word-break: break-all; }
  a { color: #38bdf8; }
</style>
</head>
<body>
<article>
  <div class="kicker">AWall</div>
  <h1>${copy.title}</h1>
  <p>${copy.subtitle}</p>
  <div class="bar">${blocks}</div>
  ${rows.join("\n  ")}
</article>
</body>
</html>`;
}

function row(label: string, value: string): string {
  return `<div class="row"><span>${label}</span><b>${value}</b></div>`;
}
