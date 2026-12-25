# ZecTreasury Agent — Shielded ZEC → BNB Chain Wallet Funding

![logo](assets/logo.svg)

**BNB Privacy Hackathon · Shielded Labs × NoirWallet track ($10,000) · "Bringing ZEC to BNB Chain"**

AI agents on BNB Chain need funded wallets, but funding them from a public
exchange account links the agent's whole on-chain history to its owner.
ZecTreasury Agent lets an agent (or its operator) fund a fresh BSC address
from **shielded ZEC**: the ZEC leg reveals no sender, amount, or counterparty;
the BSC payout leg lands at a fresh address after a denomination-bucket +
delay window. Every intent is **policy-checked before any wallet prompt**
(per-intent + daily caps, BSC allowlist, shielded-only funding, kill switch).

> **Honest status: dry-run by construction.** This repo holds no keys, signs
> nothing, and moves no funds. It produces policy-checked intents, ZIP-321
> payment URIs, and exact `@noir-wallet/sdk` send parameters. The real send
> is a Noir Wallet approval (`zcash.sendTransaction({fundingSource:'shielded'})`).
> The solver (UIVK intake watcher + BSC liquidity) is a labeled simulated
> harness + production roadmap, not deployed infrastructure. The shielded
> leg itself is proven on **Zcash testnet**: 0.125 TAZ faucet claim
> (tx `42a3cba4…3de3ce`, block 4,781,710) + 0.01 TAZ Ironwood shielded
> self-send, memo "ZecTreasury demo" (tx `874d42c0…248ff`, block
> 4,781,719) — see `examples/testnet-evidence.json`. Testnet self-send via
> Zkool, honestly not a Noir extension mainnet send.

![web desktop](assets/screenshot-web-desktop.png)
![web mobile](assets/screenshot-web-mobile.png)

## Quick start (one command)

```bash
npm install --ignore-scripts
npm run demo     # live prices + BSC block, policy-checked intent, refusal proof
npm test         # 7 tests: real checksums, policy, ZIP-321, memo binding
npm run mcp      # MCP stdio server for AI agents (5 tools)
npm run demo:web # http://localhost:4173
```

## What's real today

| Piece | Evidence |
|---|---|
| Address validation | Bech32/Bech32m checksum (ZIP-316 unified, Sapling, TEX), Base58Check transparent, EIP-55 BSC via own Keccak-256 — corrupted checksums rejected in tests |
| Noir Wallet SDK | `@noir-wallet/sdk@2.2.1` pinned dependency; `getNoirWallet`, `zcash.connect/getBalance/sendTransaction/shieldFunds/exportViewingKey` verified in installed types; web page detects `window.noirwallet` and connects |
| Live data | CoinGecko ZEC/BNB + BSC RPC block/chainId 56, keyless, failover; failures degrade to named nulls (web falls back to a timestamped snapshot, labeled stale) |
| Policy engine | Caps, allowlist, shielded-only, memo ≤512 B, fresh-address warning, kill switch — refusal proof in `evidence/demo-run.json` |
| ZIP-321 URI | `zcash:<UA>?amount=…&memo=<base64url>`; memo binds BSC recipient by SHA-256 hash only, never plaintext |
| Correlation defenses | Denomination buckets (0.01–1 ZEC), 15–120 min delay window, fresh BSC address per intent |
| MCP server | 5 tools: `validate_address`, `quote_funding`, `policy_check`, `create_intent`, `live_status` |

Sample live run (2026-12-25T01:39Z, `evidence/demo-run.json`): ZEC $803.80,
BNB $463.42, BSC block 141,322,039, 0.1 ZEC → est. 79.98 USDT after 50 bps
solver fee (estimate, not a locked quote). Over-cap + transparent-source
intent refused by policy in the same run.

## Architecture

```mermaid
flowchart LR
  A[AI agent / operator] -->|MCP or CLI| P[Policy engine<br/>caps · allowlist · shielded-only]
  P --> I[Intent: ZIP-321 URI +<br/>Noir send params + hash-bound memo]
  I --> W[Noir Wallet approval<br/>shielded ZEC send]
  W -.->|shielded leg: no sender/amount visible| S[Solver intake UA<br/>UIVK watcher — roadmap]
  S -.->|bucket + delay window| B[BNB Chain payout<br/>fresh address, BNB/USDT]
```

Solid = implemented and tested here. Dotted = production solver roadmap
(simulated lifecycle in `src/core.ts`, every state labeled `SIMULATED`).

## Why shielded ZEC, why now

- Zcash shielded pools hide sender, recipient, and amount; transparent
  funding (CEX withdrawal, t-address) publishes the link forever.
- Noir Wallet is the first consumer Zcash wallet with a dApp SDK and
  multichain (incl. BSC 56/97) support — the send path exists today.
- Shielded Labs' Crosslink (hybrid PoW/BFT finality) is a **proposal on
  Feature Net, not mainnet**; production solver confirmation policy must
  not assume it. We design for today's probabilistic finality (confirmation
  wait in the lifecycle) and adopt Crosslink finality if/when it ships.

## Above the judging bar

- **Reproducible:** `npm run demo` + `npm test` from a clean clone; evidence
  receipt committed at `evidence/demo-run.json`.
- **No fake privacy:** transparent intake/source are policy-blocked, not
  warned; memo carries a hash, not the BSC address; bucket+delay break
  amount/timing correlation on the public payout leg.
- **Agent-native:** MCP tools with the same policy engine the CLI uses —
  an LLM agent cannot bypass caps by choosing a different surface.
- **Honest limits:** see POC-REPORT.md §5 (solver not deployed, UA receiver
  decoding delegated to wallet, quote is an estimate).

## Docs

[PITCH.md](PITCH.md) · [POC-REPORT.md](POC-REPORT.md) · [DEMO-SCRIPT.md](DEMO-SCRIPT.md) ·
[SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · MIT [LICENSE](LICENSE)
