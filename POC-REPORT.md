# POC Report — ZecTreasury Agent (Shielded Labs × NoirWallet)

Date: 2026-12-25. Status: local build complete, dry-run. Nothing registered,
submitted, pushed, deployed, or posted.

## 1. Track requirements (verified 2026-12-25)
- BNB Privacy Hackathon, Shielded Labs × NoirWallet, **$10,000**, "Bringing
  ZEC to BNB Chain": practical ZEC integration — private/cross-chain
  payments, swaps, ZEC-backed lending, or wallet funding. New apps and
  existing apps with new ZEC functionality welcome.
  Source: bnbchain.org hackathon announcement (2026-12-15).
- Submissions 15 Dec 2026 12:00 UTC → **15 Jan 2027 23:59 UTC**
  (= 16 Jan 06:59 WIB); judging to 22 Jan 2027.
- Submit 4 links: codebase, app website, X/social introduction, video pitch.
- Detailed per-track rubric sits on the HackQuest track page; not fully
  readable from public pages — re-check signed-in before submit (UNCHECKED).
- Noir Wallet: `@noir-wallet/sdk@2.2.1` on npm (verified), docs at
  docs.zknoir.com; `getNoirWallet()`, `zcash.connect/getBalance/
  sendTransaction({to,amount,memo,fundingSource})/shieldFunds/
  exportViewingKey` verified in installed package types. Wallet supports
  Zcash shielded (Sapling/Orchard) + BSC mainnet 56 / testnet 97.
- Crosslink (Shielded Labs): hybrid PoW/BFT finality **proposal**, live on
  Feature Net test network only — not Zcash mainnet (ZecHub). Design does
  not assume it.

## 2. Criteria coverage (inferred rubric → evidence)
| Criterion | Evidence in repo |
|---|---|
| Practical ZEC↔BNB integration | Shielded-ZEC → BSC wallet funding intents; ZIP-321 + Noir send params; live ZEC/BNB pricing + BSC RPC |
| Privacy correctness | Shielded-only policy blocks; hash-bound memo; buckets+delay; fresh-address warning; threat model §4 |
| Functionality / working demo | `npm run demo` one command; web demo; MCP 5 tools; evidence receipt |
| Technical quality | Strict TS, 7/7 tests, checksum-grade validation both chains, CI workflow |
| UX | Mobile-first web (390px screenshot verified), plain-language policy blocks |
| Honesty / mainnet readiness | Dry-run labeled everywhere; solver roadmap M2–M4; no invented txids |

## 3. Evidence (this session)
- `npx tsc --noEmit` clean; `npm test` **7/7 pass**.
- `npm run demo` live 2026-12-25T01:39Z: ZEC $803.80, BNB $463.42
  (CoinGecko), BSC block 141,322,039 chainId 56 (bsc-dataseed), intent
  0.1 ZEC → est. 79.98 USDT @50 bps, policy refusal proof for 2 ZEC +
  transparent source. Receipt: `evidence/demo-run.json`.
- MCP stdio smoke: initialize + tools/list (5) + validate_address call OK.
- Web screenshots desktop 1280px + mobile 390px viewed; headless browser
  could not fetch live APIs (sandbox proxy), page fell back to timestamped
  snapshot labeled stale — deployed site fetches live in a normal browser.
- Demo intake address is format-valid generated, **not a controlled
  wallet**; labeled do-not-send in code, demo output, and here.

## 4. Threat model
- **Amount/timing correlation:** bucket denominations + 15–120 min delay +
  fresh BSC address; residual risk if solver volume is low (anonymity set).
- **Memo leakage:** memo carries SHA-256 binding only; salt never published.
- **Transparent-leg doxxing:** policy blocks transparent intake/source.
- **Solver trust:** production solver custodies during settlement — caps,
  viewing-key audit, and eventual Crosslink finality mitigate; today it is
  not deployed, so no custody exists.
- **Viewing-key exposure:** UIVK is read-only but reveals intake activity;
  SECURITY.md handling rules.
- **Price manipulation:** quote is an estimate with source+timestamp;
  production needs locked-quote expiry + slippage bounds.
- **Agent prompt injection:** policy engine sits below MCP/CLI surfaces;
  caps/allowlist/kill switch cannot be talked away by the agent.

## 4b. Real Zcash testnet activity (2026-12-25, operator-confirmed)
- Faucet claim **0.125 TAZ** to Zkool testnet address
  `utest1883…n43s5` (Ironwood receiver), tx
  `42a3cba4fba84e44bf5e0b943cfeb9bca4560f3d77fb68aa5c99fe9acd3de3ce`,
  CONFIRMED block 4,781,710 (testnet.zecblock.com, curl-verified).
- Shielded self-send **0.01 TAZ**, memo "ZecTreasury demo", tx
  `874d42c004b46988107699176b9d48f9342aeed1c7ffbad06bcb1de1058248ff`,
  CONFIRMED block 4,781,719, Ironwood shielded outputs (amount/recipient
  encrypted on explorer — the privacy property working as designed).
- Full record: `examples/testnet-evidence.json`. Honest scope: testnet
  (TAZ, no value), self-send, Zkool mobile wallet — **not** a Noir Wallet
  extension send and **not** mainnet. It proves the shielded leg the
  product's intents target; the BSC payout leg is still solver roadmap.

## 5. Honest limits / gaps before submit
1. Solver (UIVK watcher + BSC liquidity) simulated, not deployed — M2.
2. Shielded send proven on testnet via Zkool (§4b); a Noir Wallet
   extension send (mainnet or testnet) is still pending — send params
   match installed SDK types.
3. Unified-address validation = checksum/HRP/length; full ZIP-316 receiver
   + F4Jumble decoding delegated to wallet (stated in code).
4. Quote = estimate, not locked; fee model illustrative 50 bps.
5. HackQuest signed-in rubric UNCHECKED; 4-link submission needs publish
   repo + deploy web + record video + X post (all Lyso tap).

## 6. Comparison
| Approach | Sender privacy | Agent policy | Status |
|---|---|---|---|
| CEX → BSC wallet | none | none | live, doxxing |
| Transparent ZEC swap | none (t-addr public) | none | live |
| Manual shielded send + OTC | strong | manual | trust-heavy |
| **ZecTreasury Agent** | **shielded leg + bucket/delay** | **MCP-enforced caps** | **dry-run, solver roadmap** |
