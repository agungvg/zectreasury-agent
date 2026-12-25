import { createHash, randomBytes } from "node:crypto";
import { validateZcashAddress, validateBscAddress } from "./address.js";

/** ZecTreasury Agent core: policy-guarded shielded-ZEC -> BNB Chain wallet
 *  funding intents. Dry-run by construction: this library never holds keys,
 *  never signs, never broadcasts. Real send = Noir Wallet approval via
 *  @noir-wallet/sdk `zcash.sendTransaction({fundingSource:'shielded'})`. */

export const ZATOSHI = 100_000_000n;
export function parseZec(s: string): bigint {
  if (!/^\d+(\.\d{1,8})?$/.test(s)) throw new Error(`invalid ZEC amount "${s}" (max 8 decimals)`);
  const [whole, frac = ""] = s.split(".");
  const zat = BigInt(whole) * ZATOSHI + BigInt(frac.padEnd(8, "0"));
  if (zat <= 0n) throw new Error("amount must be > 0");
  if (zat > 21_000_000n * ZATOSHI) throw new Error("amount exceeds 21M ZEC supply");
  return zat;
}
export const formatZec = (zat: bigint): string => {
  const w = zat / ZATOSHI, f = (zat % ZATOSHI).toString().padStart(8, "0").replace(/0+$/, "");
  return f ? `${w}.${f}` : `${w}`;
};

export interface Policy {
  maxPerIntentZec: string;      // hard cap per funding intent
  maxDailyZec: string;          // rolling 24h cap
  allowlistBsc: string[];       // empty = any valid BSC address (warn)
  shieldedOnly: boolean;        // refuse transparent funding source
  requireFreshBscAddress: boolean; // warn if recipient seen before
  killSwitch: boolean;
}
export const DEFAULT_POLICY: Policy = {
  maxPerIntentZec: "0.5", maxDailyZec: "1.0", allowlistBsc: [],
  shieldedOnly: true, requireFreshBscAddress: true, killSwitch: false,
};

export interface IntentRequest {
  /** Solver/intake shielded Zcash address that receives the ZEC leg. */
  intakeZcashAddress: string;
  /** BSC address to fund (BNB or USDT payout leg). */
  bscRecipient: string;
  amountZec: string;
  payoutAsset: "BNB" | "USDT";
  fundingSource: "shielded" | "transparent" | "bonsai";
  memo?: string;
}
export interface PolicyVerdict { allow: boolean; blocks: string[]; warnings: string[] }

export class Ledger {
  entries: { at: number; zatoshi: bigint; bscRecipient: string; commitment: string }[] = [];
  spentLast24h(now = Date.now()): bigint {
    return this.entries.filter((e) => now - e.at < 86_400_000).reduce((a, e) => a + e.zatoshi, 0n);
  }
  seenRecipient(addr: string): boolean {
    return this.entries.some((e) => e.bscRecipient.toLowerCase() === addr.toLowerCase());
  }
}

export function policyCheck(req: IntentRequest, policy: Policy, ledger: Ledger): PolicyVerdict {
  const blocks: string[] = [], warnings: string[] = [];
  if (policy.killSwitch) blocks.push("kill switch engaged — all intents blocked");
  const zec = validateZcashAddress(req.intakeZcashAddress);
  if (!zec.valid) blocks.push(`intake Zcash address invalid: ${zec.reason}`);
  else if (!zec.shieldedCapable) blocks.push(`intake address is ${zec.kind} (transparent) — shielded intake required, amount/counterparty would be public`);
  const bsc = validateBscAddress(req.bscRecipient);
  if (!bsc.valid) blocks.push(`BSC recipient invalid: ${bsc.reason}`);
  if (policy.allowlistBsc.length && bsc.valid &&
      !policy.allowlistBsc.some((a) => a.toLowerCase() === req.bscRecipient.toLowerCase()))
    blocks.push("BSC recipient not on policy allowlist");
  if (!policy.allowlistBsc.length) warnings.push("no BSC allowlist configured — any valid recipient allowed");
  if (policy.shieldedOnly && req.fundingSource === "transparent")
    blocks.push("policy shieldedOnly: transparent funding source refused (leaks sender balance/history)");
  let zat: bigint | null = null;
  try { zat = parseZec(req.amountZec); } catch (e) { blocks.push((e as Error).message); }
  if (zat !== null) {
    if (zat > parseZec(policy.maxPerIntentZec))
      blocks.push(`amount ${req.amountZec} ZEC exceeds per-intent cap ${policy.maxPerIntentZec} ZEC`);
    if (ledger.spentLast24h() + zat > parseZec(policy.maxDailyZec))
      blocks.push(`rolling 24h total would exceed daily cap ${policy.maxDailyZec} ZEC`);
  }
  if (req.memo && Buffer.byteLength(req.memo, "utf8") > 512)
    blocks.push("memo exceeds 512-byte shielded memo limit");
  if (policy.requireFreshBscAddress && bsc.valid && ledger.seenRecipient(req.bscRecipient))
    warnings.push("BSC recipient reused — fresh address per intent breaks payout-leg linkability");
  return { allow: blocks.length === 0, blocks, warnings };
}

/** Denomination buckets + delay window: payout amount/timing must not
 *  uniquely fingerprint the shielded leg. */
export const BUCKETS_ZEC = ["0.01", "0.025", "0.05", "0.1", "0.25", "0.5", "1"];
export function bucketFor(amountZec: string): string | null {
  const zat = parseZec(amountZec);
  return BUCKETS_ZEC.find((b) => parseZec(b) >= zat) ?? null;
}

export interface Quote {
  amountZec: string; payoutAsset: "BNB" | "USDT";
  zecUsd: number; bnbUsd: number; grossUsd: number;
  solverFeeBps: number; estimatedPayout: string; // decimal string
  priceSource: string; pricedAt: string; label: "ESTIMATE_NOT_A_LOCKED_QUOTE";
}
export function makeQuote(amountZec: string, payoutAsset: "BNB" | "USDT",
  zecUsd: number, bnbUsd: number, solverFeeBps = 50, priceSource = "caller-supplied"): Quote {
  const grossUsd = Number(amountZec) * zecUsd;
  const netUsd = grossUsd * (1 - solverFeeBps / 10_000);
  const payout = payoutAsset === "USDT" ? netUsd : netUsd / bnbUsd;
  return { amountZec, payoutAsset, zecUsd, bnbUsd, grossUsd: +grossUsd.toFixed(2),
    solverFeeBps, estimatedPayout: payout.toFixed(payoutAsset === "USDT" ? 2 : 6),
    priceSource, pricedAt: new Date().toISOString(), label: "ESTIMATE_NOT_A_LOCKED_QUOTE" };
}

export interface Intent {
  id: string; commitment: string; bucketZec: string | null;
  delayWindowMinutes: [number, number];
  zip321Uri: string;
  noirSendParams: { to: string; amount: string; memo: string; fundingSource: string };
  memoBinding: string; status: "DRY_RUN_CREATED_NOT_SENT";
  verdict: PolicyVerdict; quote: Quote | null;
}
/** Memo binds BSC recipient by hash only — the shielded memo never carries
 *  the plaintext BSC address. */
export function createIntent(req: IntentRequest, policy: Policy, ledger: Ledger,
  quote: Quote | null = null, salt = randomBytes(16).toString("hex")): Intent {
  const verdict = policyCheck(req, policy, ledger);
  if (!verdict.allow) throw new Error(`policy blocked intent: ${verdict.blocks.join("; ")}`);
  const bsc = validateBscAddress(req.bscRecipient).checksummed!;
  const memoBinding = createHash("sha256").update(`zec-treasury:v1:${bsc.toLowerCase()}:${salt}`).digest("hex");
  const memo = `zt1:${memoBinding.slice(0, 40)}`;
  const commitment = createHash("sha256")
    .update(JSON.stringify({ ...req, bscRecipient: bsc.toLowerCase(), salt })).digest("hex");
  const memoB64 = Buffer.from(memo, "utf8").toString("base64url");
  const zip321Uri = `zcash:${req.intakeZcashAddress}?amount=${req.amountZec}&memo=${memoB64}`;
  const intent: Intent = {
    id: commitment.slice(0, 16), commitment, bucketZec: bucketFor(req.amountZec),
    delayWindowMinutes: [15, 120], zip321Uri,
    noirSendParams: { to: req.intakeZcashAddress, amount: req.amountZec, memo, fundingSource: req.fundingSource },
    memoBinding, status: "DRY_RUN_CREATED_NOT_SENT", verdict, quote,
  };
  ledger.entries.push({ at: Date.now(), zatoshi: parseZec(req.amountZec), bscRecipient: bsc, commitment });
  return intent;
}

/** Simulated solver lifecycle — labeled, no funds, no txids. Shows the
 *  state machine a production solver (UIVK watcher + BSC liquidity) runs. */
export const SOLVER_STATES = [
  "intent_created", "shielded_leg_detected_via_uivk_SIMULATED",
  "confirmations_wait_SIMULATED", "bucket_delay_window_SIMULATED",
  "bsc_payout_SIMULATED", "complete_SIMULATED",
] as const;
export function simulateLifecycle(intent: Intent) {
  return SOLVER_STATES.map((state, i) => ({
    step: i + 1, state, intentId: intent.id,
    note: state.endsWith("SIMULATED")
      ? "harness only — production needs solver UIVK watcher, BSC liquidity, and Crosslink/confirmation policy"
      : "real: policy-checked intent + ZIP-321 URI + Noir SDK send params",
  }));
}
