#!/usr/bin/env node
import { bech32Encode, validateZcashAddress, validateBscAddress } from "./address.js";
import { DEFAULT_POLICY, Ledger, createIntent, makeQuote, simulateLifecycle } from "./core.js";
import { fetchLive } from "./live.js";
import { runMcp } from "./mcp.js";

/** Demo intake: format-valid unified-style address generated locally for
 *  validation/demo ONLY. Not a wallet anyone controls — never send funds. */
export function demoIntakeAddress(): string {
  const data = Array.from({ length: 64 }, (_, i) => (i * 7 + 13) % 32);
  return bech32Encode("u", data, "bech32m");
}
const DEMO_BSC = "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe"; // EIP-55 spec example

async function demo(): Promise<void> {
  const live = await fetchLive();
  const intake = demoIntakeAddress();
  const ledger = new Ledger();
  const quote = live.zecUsd !== null && live.bnbUsd !== null
    ? makeQuote("0.1", "USDT", live.zecUsd, live.bnbUsd, 50, live.priceSource) : null;
  const intent = createIntent(
    { intakeZcashAddress: intake, bscRecipient: DEMO_BSC, amountZec: "0.1",
      payoutAsset: "USDT", fundingSource: "shielded" },
    DEFAULT_POLICY, ledger, quote);
  // Policy refusal proof: over-cap + transparent source must block.
  let refusal = "";
  try {
    createIntent({ intakeZcashAddress: intake, bscRecipient: DEMO_BSC, amountZec: "2",
      payoutAsset: "BNB", fundingSource: "transparent" }, DEFAULT_POLICY, ledger);
  } catch (e) { refusal = (e as Error).message; }
  console.log(JSON.stringify({
    product: "ZecTreasury Agent — shielded ZEC -> BNB Chain wallet funding (dry-run)",
    live, demoIntakeAddress: intake,
    demoIntakeNote: "format-valid generated address, NOT a controlled wallet — do not send funds",
    intakeValidation: validateZcashAddress(intake),
    bscValidation: validateBscAddress(DEMO_BSC),
    intent, lifecycle: simulateLifecycle(intent),
    policyRefusalProof: refusal,
    realSendPath: "Noir Wallet extension approval via @noir-wallet/sdk zcash.sendTransaction(noirSendParams); solver UIVK watcher + BSC liquidity = production roadmap",
  }, null, 2));
}
const cmd = process.argv[2] ?? "demo";
if (cmd === "demo") await demo();
else if (cmd === "mcp") await runMcp();
else if (cmd === "validate") {
  const [, , , chain, address] = process.argv;
  console.log(JSON.stringify(chain === "bsc" ? validateBscAddress(address) : validateZcashAddress(address), null, 2));
} else { console.error("usage: zec-treasury <demo|mcp|validate zcash|bsc <address>>"); process.exit(2); }
