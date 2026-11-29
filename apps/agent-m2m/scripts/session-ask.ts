/**
 * One session against POST /v1/ask.
 *
 * Reads STELLAR_SECRET and API_KEY from the environment and never prints them.
 * On 402 it signs the XLM rail and repeats the same question.
 */
import { createPaymentClient, createStellarScheme, parseNetwork } from "../src/payment.js";
import { DEFAULT_RPC_URL } from "../src/config.js";

const base = (process.env["BASE_URL"] ?? "http://127.0.0.1:8402").replace(/\/+$/, "");
const apiKey = process.env["API_KEY"];
const secret = process.env["STELLAR_SECRET"];
if (!apiKey || !secret) {
  process.stderr.write("API_KEY and STELLAR_SECRET are required\n");
  process.exit(1);
}

const questions = [
  "qual o preco da camera?",
  "tem lente?",
  "para que serve o tripe?",
  "qual o id do microfone?",
];

const network = parseNetwork("stellar:testnet");
const { scheme } = createStellarScheme({
  secret,
  network,
  rpcUrl: process.env["SOROBAN_RPC_URL"] ?? DEFAULT_RPC_URL,
});
const payments = createPaymentClient({ network, scheme, preferred: "xlm" });

type AskBody = {
  q?: string;
  answer?: string;
  error?: string;
  extensions?: { awall?: { card?: string; url?: string } };
};

async function call(question: string, signature?: string): Promise<{ status: number; body: AskBody; settle: string | null }> {
  const headers = new Headers({
    authorization: `Bearer ${apiKey}`,
    "content-type": "application/json",
  });
  if (signature) headers.set("payment-signature", signature);
  const response = await fetch(`${base}/v1/ask`, {
    method: "POST",
    headers,
    body: JSON.stringify({ q: question }),
  });
  const text = await response.text();
  let body: AskBody = {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null) body = parsed as AskBody;
  } catch {
    body = { error: text.slice(0, 200) };
  }
  const receipt = response.headers.get("payment-response");
  let settle: string | null = null;
  if (receipt) {
    const decoded = payments.decodeSettlement((name) => response.headers.get(name));
    settle = decoded?.transaction ?? null;
  }
  if (response.status === 402 && !signature) {
    try {
      const required = payments.decodePaymentRequired((name) => response.headers.get(name), body);
      const payload = await payments.createPaymentPayload(required);
      const encoded = payments.encodePaymentSignatureHeader(payload);
      const signed = encoded["PAYMENT-SIGNATURE"] ?? encoded["payment-signature"];
      if (!signed) throw new Error("payment client returned no PAYMENT-SIGNATURE header");
      return call(question, signed);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "sign failed";
      process.stdout.write(`sign_failed: ${message}\n`);
    }
  }
  return { status: response.status, body, settle };
}

for (const question of questions) {
  const result = await call(question);
  const awall = result.body.extensions?.awall;
  process.stdout.write(`\n--- ${result.status} q=${question}\n`);
  if (result.body.answer) process.stdout.write(`answer: ${result.body.answer}\n`);
  if (result.body.error && !awall?.card) process.stdout.write(`error: ${result.body.error}\n`);
  if (awall?.card) process.stdout.write(`${awall.card}\n`);
  if (awall?.url) process.stdout.write(`url: ${awall.url}\n`);
  if (result.settle) process.stdout.write(`tx: ${result.settle}\n`);
}
