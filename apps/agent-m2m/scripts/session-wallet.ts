/**
 * Create the two testnet accounts for one local AI session and fund them.
 *
 * Writes secrets only to `apps/agent-m2m/.env`. Prints public addresses.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Keypair } from "@stellar/stellar-sdk";
import { DEFAULT_FRIENDBOT_URL } from "../src/config.js";

const ENV_FILE = fileURLToPath(new URL("../.env", import.meta.url));

function readEnv(text: string): Map<string, string> {
  const entries = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^(STELLAR_SECRET|STELLAR_PAY_TO_SECRET|STELLAR_PAY_TO|API_KEY)=(.*)$/.exec(line);
    if (match?.[1] && match[2]) entries.set(match[1], match[2]);
  }
  return entries;
}

async function fund(address: string): Promise<void> {
  const response = await fetch(`${DEFAULT_FRIENDBOT_URL}?addr=${address}`);
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`friendbot ${response.status} for ${address}: ${detail.slice(0, 180)}`);
  }
}

const current = existsSync(ENV_FILE) ? readEnv(readFileSync(ENV_FILE, "utf8")) : new Map<string, string>();

function secret(name: string): string {
  const existing = current.get(name);
  if (existing) return existing;
  const created = Keypair.random().secret();
  current.set(name, created);
  return created;
}

const payerSecret = secret("STELLAR_SECRET");
const payeeSecret = secret("STELLAR_PAY_TO_SECRET");
const payer = Keypair.fromSecret(payerSecret).publicKey();
const payee = Keypair.fromSecret(payeeSecret).publicKey();
current.set("STELLAR_PAY_TO", payee);
if (!current.get("API_KEY")) current.set("API_KEY", `ask_${crypto.randomUUID().replaceAll("-", "")}`);

const lines = [
  "# Testnet session. Gitignored. Do not commit.",
  `STELLAR_SECRET=${current.get("STELLAR_SECRET")}`,
  `STELLAR_PAY_TO_SECRET=${current.get("STELLAR_PAY_TO_SECRET")}`,
  `STELLAR_PAY_TO=${payee}`,
  `API_KEY=${current.get("API_KEY")}`,
  "",
];
writeFileSync(ENV_FILE, lines.join("\n"), { mode: 0o600 });

await fund(payer);
await fund(payee);

process.stdout.write(`payer ${payer}\n`);
process.stdout.write(`payee ${payee}\n`);
process.stdout.write(`api_key_set yes\n`);
