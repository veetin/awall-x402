# 05 — Roadmap

Registro histórico do plano de execução do Hack Brasil 2026 (janela de entrega
de 15 a 30 de novembro de 2026) e do estado pós-entrega. O MVP está implementado
e o playground público está no ar em
[awall.yield2pay.com](https://awall.yield2pay.com).

Regra do hackathon que guiou o corte de escopo: o repositório precisava ser
público, criado após a abertura (4 de novembro de 2026), com licença que
permitisse ao júri ler, executar e testar. Boilerplate open source já público era
exceção permitida.

## Marcos da entrega (novembro de 2026)

Cronograma original da janela de 15 a 30 de novembro de 2026, preservado como
registro histórico:

| Dia | Entrega | Pronto quando |
| --- | --- | --- |
| 15/11 | Esqueleto do monorepo; `origin-demo` no ar; proxy repassando tráfego; policy YAML carregando; token bucket por identidade. **Em paralelo: setup Stellar** — duas contas de testnet pelo friendbot, trustline de USDC nas duas, USDC de testnet na conta do agente, e probe no `/supported` do facilitator confirmando `exact` em `stellar:testnet` | `curl` atravessa o gateway e o 101º pedido no minuto recebe 402 com corpo JSON; uma transferência manual de USDC entre as duas contas funciona |
| 16-17/11 | Trilho M2M completo em Stellar testnet: `PaymentRequired` com `areFeesSponsored`, revalidação dos termos, `/verify`, `/settle`, crédito | `apps/agent-m2m` roda em loop, toma 402, assina auth entries, paga e continua sem intervenção |
| 18-19/11 | Ledger em Postgres: identidades, offers, payments, lançamentos, idempotência, estorno de 5xx | teste de invariante `sum(delta_credits) = credit_balance` passa; webhook duplicado não credita duas vezes |
| 20-21/11 | Trilho Pix: offer com cobrança AbacatePay, página de paywall, webhook, polling de status | humano paga Pix no ambiente de teste e o agente assistido retoma sozinho |
| 22/11 | `specs/scheme_pix.md` escrito no formato do template oficial de schemes | documento completo, com fluxo, campos obrigatórios e considerações de segurança |
| 23-24/11 | Escore de abuso e preço dinâmico; headers informativos; recibos | duas identidades com padrões diferentes recebem preços diferentes, visível no console |
| 25/11 | Plano de controle no gateway (`/awall/stats/*`, `/awall/identities`, `/awall/payments`) e console em Vite + React, fase 1 de [08-dashboard.md](08-dashboard.md): ao vivo por SSE, receita por trilho, requisições recuperadas, política em leitura | console reflete a demo em tempo real, sem recarregar, com token de administrador |
| 26/11 | Deploy HTTPS (gateway e console), seed de demonstração, `scripts/demo.sh` | roteiro inteiro roda contra a URL pública |
| 27/11 | Endurecimento: testes, tratamento de erro do facilitator, `settlement_pending`, limites de corpo e timeout | suíte verde; falha do facilitator não derruba o gateway |
| 28/11 | README final, vídeo de 3 minutos, submissão | submetido |
| 29-30/11 | Folga | — |

## Ordem de implementação dentro do gateway

A ordem importa, porque cada etapa é demonstrável sozinha:

1. Proxy burro (repassa tudo).
2. Política + custo em créditos + token bucket → 402 sem pagamento ainda (corpo JSON).
3. `PaymentRequired` correto no header, offer no banco.
4. Verificação e liquidação `exact`, crédito, débito de créditos.
5. Ledger persistido e idempotência.
6. Trilho Pix sobre a mesma offer.
7. Escore de abuso multiplicando o preço.
8. Observabilidade: plano de controle no gateway, SSE, recibos, e o console da
   fase 1 (`docs/08-dashboard.md`).
9. Rota medida: custo em créditos calculado a partir da medição da origin.

## Cortes de escopo, em ordem de sacrifício

Ordem planejada de sacrifício caso o cronograma apertasse. Cada corte era uma
decisão consciente, não uma falha. Na entrega efetiva do MVP, os itens 1 a 4
acabaram implementados (rotas `metered: true`, multiplicador de preço por
escore de abuso, console completo e `PUT /awall/policy` no plano de controle —
desabilitado em modo somente leitura no playground público).

1. **Rota medida** (`metered: true`, custo em créditos calculado após a resposta). O
   custo fixo por rota já sustenta a narrativa inteira.
2. **Preço dinâmico por escore de abuso** → multiplicador fixo por tier. O escore
   continua sendo calculado e exibido, só não altera preço.
3. **Console da fase 2** (edição de política com versionamento e auditoria) → a
   política continua só no YAML do servidor.
4. **Console da fase 1 completo** → uma tela só: tabela ao vivo por SSE mais os
   três números de receita.
5. **Promoção de identidade** (fingerprint para wallet) → identidade só por chave
   de API.
6. **Recibos por identidade** → extrato só no console.

Não cortáveis, porque são a tese do projeto: 402 em vez de 429, trilho M2M em
stablecoin, trilho Pix para agente assistido, ledger com idempotência.

## Registrado e fora do escopo desta submissão

**Solana como segundo trilho `exact`.** Decidido em 27/11 não entrar antes de
30/11; a landing a mostra só como "em breve". O que se sabe, para não refazer a
pesquisa:

- O facilitator `https://www.x402.org/facilitator/supported` já anuncia `exact`
  em `solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1` (devnet) e paga a taxa
  (`extra.feePayer`). Conferido em 27/11.
- O pacote é `@x402/svm` (2.32.0), com `@solana/kit` como peer dependency.
- USDC na Solana tem **6 decimais**, não 7: 0,50 USDC são `"500000"`. A regra 2 do
  AGENTS.md hoje fala só de Stellar e precisa cobrir as duas redes.
- Pede mudança de schema (a offer guarda um valor de USDC só, em 7 decimais),
  gateway com várias redes no `accepts`, `/verify` e `/settle` por rede, e um
  agente com carteira Solana. O USDC de devnet vem do faucet web da Circle.

## Testes mínimos

- Unidade: cálculo de créditos por rota, token bucket, multiplicador de abuso,
  codificação e decodificação base64 dos três headers, e conversão de preço para
  unidades atômicas com 7 decimais (o erro de decimais é o mais provável do
  projeto).
- Invariante: ledger (soma dos lançamentos igual ao saldo) como teste de
  propriedade.
- Integração: 402 → pagamento → 200, com facilitator falso; webhook duplicado;
  origin 5xx gera estorno; cliente adulterando `amount` no `accepted` é rejeitado.
- Ponta a ponta: `scripts/demo.sh` como teste executável do roteiro da demo.

## Infraestrutura

- Gateway: um container, deploy em Fly.io ou Railway, HTTPS gerenciado.
- Console: Vercel.
- Postgres: Neon, free tier.
- Segredos necessários: endereço Stellar de recebimento (`payTo`; a chave privada
  dele não entra no gateway), URL do facilitator, URL do Soroban RPC, chave de API
  da AbacatePay, segredo do webhook, URL do Postgres. A chave privada do agente de
  demonstração vive só em `apps/agent-m2m`, e é de testnet.
- Nenhum segredo no repositório. `.env.example` documenta todos.

## Entregáveis da submissão

- Repositório público com licença MIT e README explicando a execução local
  (`pnpm dev` e `./scripts/demo.sh`).
- Demo HTTPS acessível em [awall.yield2pay.com](https://awall.yield2pay.com),
  documentada em [09-guia-avaliador.md](09-guia-avaliador.md): qualquer
  `x-api-key`, trilho `exact` ativo em XLM na `stellar:testnet` com carteira
  autoprovisionada via friendbot (`POST /awall/playground/wallet`) e trilho
  `pix` anunciado no `402` sem `brCode` (inativo sem provedor configurado no
  playground).
- Roteiro do vídeo de 3 minutos em [06-demo-e-pitch.md](06-demo-e-pitch.md).
- Nome, resumo e descrição na trilha *Pagamentos e finanças* do Hack Brasil
  2026.
