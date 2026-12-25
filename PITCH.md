# Pitch — ZecTreasury Agent

**One line:** Fund BNB Chain agent wallets from shielded ZEC, so an agent's
on-chain life isn't permanently linked to whoever paid for its gas.

## Problem
AI agents are becoming economic actors on BNB Chain, but their wallets are
funded transparently: CEX withdrawal → agent address, public forever. Anyone
can map agent → operator → strategy → balances. Privacy tools for humans
don't fit agents: agents need programmatic intents, hard spending policy,
and an approval boundary a human controls.

## Solution
Policy-guarded funding intents: agent requests via MCP/CLI → policy engine
(caps, allowlist, shielded-only, kill switch) → ZIP-321 URI + Noir Wallet
shielded send params → human approves in Noir Wallet → solver pays BNB/USDT
to a fresh BSC address after bucket+delay. Memo binds recipient by hash.

## Why us / differentiation
- Agent-first (MCP + policy), not another manual swap UI.
- Real checksum-grade address validation on both chains; policy refusals
  are executable proofs, not copy.
- Honest dry-run: no invented txids, solver labeled simulated, Crosslink
  status stated correctly (proposal/Feature Net).

## Market / GTM
Agent frameworks and agent-wallet providers on BNB Chain; privacy-conscious
treasuries; ZEC holders who want BSC DeFi access without doxxing. Revenue:
solver fee (modeled 50 bps) once liquidity is live; SDK/policy layer stays
open source (MIT) for framework integration.

## Roadmap
- M1 (hackathon): intent layer, policy, MCP, web, evidence — done.
- M2: solver MVP — UIVK watcher, testnet ZEC → BSC testnet payout, capped.
- M3: mainnet solver with liquidity limits, viewing-key audit exports.
- M4: framework integrations (agent kits), Crosslink finality adoption if shipped.

## Deck outline (7 slides)
1. Problem: transparent agent funding. 2. Shielded ZEC primitive.
3. Product flow (architecture). 4. Policy/MCP demo. 5. Evidence + tests.
6. Market/GTM + fee model. 7. Roadmap + honest limits + ask.
