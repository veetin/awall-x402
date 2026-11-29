import { describe, expect, it } from "vitest";
import { formatAtomic, renderCard, stellarTxUrl } from "../src/card.js";

describe("formatAtomic", () => {
  it("renders 5.00 XLM from 7-decimal atomic units", () => {
    expect(formatAtomic("50000000", 7)).toBe("5.00");
  });

  it("keeps a scaled price exact", () => {
    expect(formatAtomic("68000000", 7)).toBe("6.80");
  });

  it("does not treat a 6-decimal USDC figure as XLM", () => {
    expect(formatAtomic("5000000", 7)).toBe("0.50");
  });
});

describe("stellarTxUrl", () => {
  const hash = "1193d51bc83e0831e775b3f7fd13049f21f1868364008e905540be56375a048d";

  it("links a testnet hash", () => {
    expect(stellarTxUrl("stellar:testnet", hash)).toBe(
      `https://stellar.expert/explorer/testnet/tx/${hash}`,
    );
  });

  it("refuses a missing hash", () => {
    expect(stellarTxUrl("stellar:testnet", "")).toBeNull();
  });
});

describe("renderCard", () => {
  it("prints the measured meter and nothing invented", () => {
    const rendered = renderCard({
      phase: "required",
      freeRemaining: 0,
      freeLimit: 3,
      costCredits: 1,
      creditBalance: "0",
      packCredits: 10000,
      xlmAtomic: "50000000",
      txUrl: null,
    });
    expect(rendered.markdown).toContain("**0/3**");
    expect(rendered.markdown).toContain("**5.00 XLM**");
    expect(rendered.markdown).not.toContain("stellar.expert");
    expect(rendered.html).toContain("0/3");
    expect(rendered.html).toContain("#f59e0b");
  });
});
