import { describe, expect, it } from "vitest";
import { readConfig } from "../src/config.js";
import { judgePrompt, renderJudgePage } from "../src/judge.js";

describe("judge page", () => {
  it("hides the prompt when the payer secret is absent", () => {
    const html = renderJudgePage({
      baseUrl: "https://awall.example",
      apiKey: "ask_hidden",
      payerSecret: "",
    });
    expect(html).toContain("ainda não foi publicada");
    expect(html).not.toContain("ask_hidden");
    expect(readConfig({}).demoPayerSecret).toBe("");
  });

  it("fills the public URL and escapes the key", () => {
    const html = renderJudgePage({
      baseUrl: "https://awall.example/",
      apiKey: "ask_<x>",
      payerSecret: "SDEMO",
    });
    expect(html).toContain("https://awall.example/v1/ask");
    expect(html).toContain("grátis · restam <strong>2/3</strong>");
    expect(html).toContain("ask_&lt;x&gt;");
    expect(html).not.toContain("ask_<x>");
    const prompt = judgePrompt({ baseUrl: "https://awall.example/", apiKey: "ask_a", payerSecret: "SDEMO" });
    expect(prompt).toContain("npm install @x402/stellar@2.31.0 @x402/fetch@2.31.0");
    expect(prompt).toContain("Antes de instalar qualquer coisa");
    expect(prompt).toContain("exatamente 5 chamadas");
    expect(prompt).toContain("awall.mjs");
    const script = prompt.slice(prompt.indexOf("// awall.mjs"));
    expect(script).toContain("AWALL_PAYER_SECRET");
    expect(script).toContain("clampSorobanFee");
    expect(script).not.toContain("SDEMO");
    expect(html).toContain('id="lang"');
    expect(html).toContain(">Português</option>");
    expect(html).toContain(">English</option>");
    expect(html).toContain("Instead of blocking, the API charges.");
    const english = judgePrompt(
      { baseUrl: "https://awall.example/", apiKey: "ask_a", payerSecret: "SDEMO" },
      "en",
    );
    expect(english).toContain("Before installing anything");
    expect(english).toContain("exactly 5 calls");
    expect(english).toContain("https://awall.example/v1/ask");
    expect(english).toContain("Bearer ask_a");
  });
});
