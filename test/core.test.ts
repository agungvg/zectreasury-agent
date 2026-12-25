import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { bech32Encode, validateZcashAddress, validateBscAddress, keccak256 } from "../src/address.js";
import { parseZec, formatZec, DEFAULT_POLICY, Ledger, policyCheck, createIntent, bucketFor } from "../src/core.js";

const intake = bech32Encode("u", Array.from({ length: 64 }, (_, i) => (i * 7 + 13) % 32), "bech32m");
const BSC = "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe";
const req = { intakeZcashAddress: intake, bscRecipient: BSC, amountZec: "0.1",
  payoutAsset: "USDT" as const, fundingSource: "shielded" as const };

function base58Check(payload: Buffer): string {
  const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const chk = createHash("sha256").update(createHash("sha256").update(payload).digest()).digest().subarray(0, 4);
  let n = BigInt("0x" + Buffer.concat([payload, chk]).toString("hex"));
  let out = "";
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; }
  return out;
}

describe("address validation (real checksums)", () => {
  it("accepts format-valid unified, rejects corrupted checksum", () => {
    expect(validateZcashAddress(intake)).toMatchObject({ valid: true, kind: "unified", shieldedCapable: true });
    const bad = intake.slice(0, -1) + (intake.endsWith("q") ? "p" : "q");
    expect(validateZcashAddress(bad).valid).toBe(false);
  });
  it("sapling bech32 + transparent base58check kinds", () => {
    const zs = bech32Encode("zs", Array.from({ length: 64 }, (_, i) => i % 32), "bech32");
    expect(validateZcashAddress(zs)).toMatchObject({ valid: true, kind: "sapling" });
    const t = base58Check(Buffer.concat([Buffer.from([0x1c, 0xb8]), Buffer.alloc(20, 7)]));
    expect(validateZcashAddress(t)).toMatchObject({ valid: true, kind: "transparent-p2pkh", shieldedCapable: false });
    expect(validateZcashAddress(t.slice(0, -1) + "1").valid).toBe(false);
  });
  it("EIP-55 checksum + keccak vector", () => {
    expect(keccak256(Buffer.alloc(0)).toString("hex"))
      .toBe("c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
    expect(validateBscAddress(BSC)).toMatchObject({ valid: true, checksummed: BSC });
    expect(validateBscAddress("0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAf").valid).toBe(false);
    expect(validateBscAddress("0x123").valid).toBe(false);
  });
});
describe("amounts + policy", () => {
  it("zatoshi exactness", () => {
    expect(parseZec("0.1")).toBe(10_000_000n);
    expect(formatZec(10_000_000n)).toBe("0.1");
    expect(() => parseZec("0.000000001")).toThrow();
    expect(() => parseZec("21000001")).toThrow();
  });
  it("allows compliant intent, blocks over-cap / transparent / kill switch", () => {
    expect(policyCheck(req, DEFAULT_POLICY, new Ledger()).allow).toBe(true);
    expect(policyCheck({ ...req, amountZec: "2" }, DEFAULT_POLICY, new Ledger()).allow).toBe(false);
    expect(policyCheck({ ...req, fundingSource: "transparent" }, DEFAULT_POLICY, new Ledger()).allow).toBe(false);
    expect(policyCheck(req, { ...DEFAULT_POLICY, killSwitch: true }, new Ledger()).allow).toBe(false);
    expect(policyCheck({ ...req, memo: "x".repeat(513) }, DEFAULT_POLICY, new Ledger()).allow).toBe(false);
  });
  it("daily cap + allowlist + reuse warning", () => {
    const ledger = new Ledger();
    createIntent(req, DEFAULT_POLICY, ledger, null, "salt1");
    const v = policyCheck(req, DEFAULT_POLICY, ledger);
    expect(v.warnings.join()).toContain("reused");
    expect(policyCheck(req, { ...DEFAULT_POLICY, allowlistBsc: ["0x0000000000000000000000000000000000000001"] }, new Ledger()).allow).toBe(false);
  });
  it("intent: ZIP-321, hash-bound memo, no plaintext BSC in memo, buckets", () => {
    const intent = createIntent(req, DEFAULT_POLICY, new Ledger(), null, "salt2");
    expect(intent.zip321Uri.startsWith(`zcash:${intake}?amount=0.1&memo=`)).toBe(true);
    expect(intent.noirSendParams).toMatchObject({ fundingSource: "shielded", amount: "0.1" });
    expect(intent.noirSendParams.memo).not.toContain(BSC.slice(2, 12));
    expect(intent.status).toBe("DRY_RUN_CREATED_NOT_SENT");
    expect(bucketFor("0.07")).toBe("0.1");
    expect(bucketFor("5")).toBeNull();
  });
});
