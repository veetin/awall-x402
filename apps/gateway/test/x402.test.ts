import { describe, expect, it } from "vitest";
import type { Offer } from "@awall/ledger";
import { decodeHeader, encodeHeader } from "@awall/settlement";
import { STELLAR_TESTNET_USDC, STELLAR_TESTNET_XLM, readConfig } from "../src/config.js";
import { buildPaymentRequired, publicRequestUrl } from "../src/x402.js";

describe("x402 header codec", () => {
  it("round-trips an object through base64", () => {
    const value = { x402Version: 2, accepts: [{ scheme: "exact" }] };
    const encoded = encodeHeader(value);
    expect(encoded).not.toContain("{");
    const decoded = decodeHeader(encoded);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.value["x402Version"]).toBe(2);
  });

  it("decodes the example from the HTTP transport spec", () => {
    const decoded = decodeHeader(
      encodeHeader({ x402Version: 2, error: "PAYMENT-SIGNATURE header is required" }),
    );
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.value["x402Version"]).toBe(2);
  });
});

/** Offer row with the fields `buildPaymentRequired` reads. */
function offer(): Offer {
  return {
    id: "ofr_test",
    identityId: "idt_test",
    packCredits: 10_000,
    priceUsdcAtomic: "5000000",
    priceXlmAtomic: "50000000",
    priceBrlCents: 394,
    multiplier: 1,
    network: "stellar:testnet",
    asset: STELLAR_TESTNET_USDC,
    xlmAsset: STELLAR_TESTNET_XLM,
    payTo: "GEXAMPLETESTNETRECEIVINGACCOUNTFORTESTSONLYAAAAAAAAAA",
    rails: ["exact", "pix"],
    exactAssets: ["usdc"],
    pixChargeId: null,
    pixBrCode: null,
    status: "pending",
    expiresAt: new Date("2026-12-12T00:15:00.000Z"),
    createdAt: new Date("2026-12-12T00:00:00.000Z"),
  };
}

describe("resource.url behind a TLS-terminating proxy", () => {
  it("advertises https when the socket URL is http", () => {
    // The Node adapter builds `c.req.url` from the socket, so behind Caddy the
    // scheme is http and the host can be internal. The advertised URL has to
    // come from the public base instead.
    const config = readConfig({ AWALL_PUBLIC_BASE_URL: "https://awall.example.com" });
    const required = buildPaymentRequired(
      "http://10.0.0.4:8402/v1/search?q=camera",
      offer(),
      config,
      "/awall",
    );
    expect(required.resource.url).toBe("https://awall.example.com/v1/search?q=camera");
  });

  it("keeps path and query and drops a trailing slash on the base", () => {
    const config = readConfig({ AWALL_PUBLIC_BASE_URL: "https://awall.example.com/" });
    expect(publicRequestUrl("http://127.0.0.1:8402/v1/items/7?page=2", config.publicBaseUrl)).toBe(
      "https://awall.example.com/v1/items/7?page=2",
    );
  });

  it("accepts a path-only request URL", () => {
    expect(publicRequestUrl("/v1/search?q=camera", "https://awall.example.com")).toBe(
      "https://awall.example.com/v1/search?q=camera",
    );
  });
});
