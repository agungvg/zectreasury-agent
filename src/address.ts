import { createHash } from "node:crypto";

/** Real address validation: Bech32/Bech32m checksum (BIP-173/350),
 *  Base58Check (double-SHA256), EIP-55 (Keccak-256). No regex-only checks. */

const B32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
function polymod(values: number[]): number {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GEN[i];
  }
  return chk >>> 0;
}
function hrpExpand(hrp: string): number[] {
  const out: number[] = [];
  for (const c of hrp) out.push(c.charCodeAt(0) >>> 5);
  out.push(0);
  for (const c of hrp) out.push(c.charCodeAt(0) & 31);
  return out;
}
export interface Bech32Decoded { hrp: string; data: number[]; encoding: "bech32" | "bech32m" }
export function bech32Decode(addr: string): Bech32Decoded | null {
  if (addr.length < 8 || addr.length > 512) return null;
  if (addr !== addr.toLowerCase() && addr !== addr.toUpperCase()) return null;
  const s = addr.toLowerCase();
  const pos = s.lastIndexOf("1");
  if (pos < 1 || pos + 7 > s.length) return null;
  const hrp = s.slice(0, pos);
  const data: number[] = [];
  for (const c of s.slice(pos + 1)) {
    const v = B32.indexOf(c);
    if (v === -1) return null;
    data.push(v);
  }
  const pm = polymod([...hrpExpand(hrp), ...data]);
  const encoding = pm === 1 ? "bech32" : pm === 0x2bc830a3 ? "bech32m" : null;
  if (!encoding) return null;
  return { hrp, data: data.slice(0, -6), encoding };
}
export function bech32Encode(hrp: string, data: number[], encoding: "bech32" | "bech32m"): string {
  const const_ = encoding === "bech32" ? 1 : 0x2bc830a3;
  const pm = polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ const_;
  const checksum = [0, 1, 2, 3, 4, 5].map((i) => (pm >>> (5 * (5 - i))) & 31);
  return hrp + "1" + [...data, ...checksum].map((d) => B32[d]).join("");
}

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58CheckDecode(addr: string): Buffer | null {
  let n = 0n;
  for (const c of addr) {
    const v = B58.indexOf(c);
    if (v === -1) return null;
    n = n * 58n + BigInt(v);
  }
  let hex = n.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  const body = Buffer.from(hex, "hex");
  const leading = addr.match(/^1*/)?.[0].length ?? 0;
  const raw = Buffer.concat([Buffer.alloc(leading), body]);
  if (raw.length < 5) return null;
  const payload = raw.subarray(0, -4);
  const checksum = raw.subarray(-4);
  const hash = createHash("sha256").update(createHash("sha256").update(payload).digest()).digest();
  return hash.subarray(0, 4).equals(checksum) ? Buffer.from(payload) : null;
}

/* Keccak-256 (original Keccak padding, not SHA3) for EIP-55. */
const RC = [0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,0x000000000000808bn,0x0000000080000001n,0x8000000080008081n,0x8000000000008009n,0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,0x000000000000800an,0x800000008000000an,0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n];
const RHO = [0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
const PI = [0,10,20,5,15,16,1,11,21,6,7,17,2,12,22,23,8,18,3,13,14,24,9,19,4];
const MASK = (1n << 64n) - 1n;
const rotl = (x: bigint, n: number) => n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK;
export function keccak256(input: Buffer): Buffer {
  const rate = 136;
  const state = new Array<bigint>(25).fill(0n);
  const padded = Buffer.concat([input, Buffer.from([0x01])]);
  const blocks = Math.ceil(padded.length / rate);
  const buf = Buffer.alloc(blocks * rate);
  padded.copy(buf);
  buf[buf.length - 1] |= 0x80;
  for (let b = 0; b < blocks; b++) {
    for (let i = 0; i < rate / 8; i++) state[i] ^= buf.readBigUInt64LE(b * rate + i * 8);
    for (let round = 0; round < 24; round++) {
      const c = [0,1,2,3,4].map((x) => state[x] ^ state[x+5] ^ state[x+10] ^ state[x+15] ^ state[x+20]);
      const d = [0,1,2,3,4].map((x) => c[(x+4)%5] ^ rotl(c[(x+1)%5], 1));
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) state[x+5*y] ^= d[x];
      const next = new Array<bigint>(25).fill(0n);
      for (let i = 0; i < 25; i++) next[PI[i]] = rotl(state[i], RHO[i]);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++)
        state[x+5*y] = next[x+5*y] ^ ((~next[(x+1)%5+5*y]) & next[(x+2)%5+5*y]) & MASK;
      state[0] ^= RC[round];
    }
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) out.writeBigUInt64LE(state[i], i * 8);
  return out;
}

export type ZcashAddressKind = "unified" | "sapling" | "transparent-p2pkh" | "transparent-p2sh" | "tex";
export interface ZcashAddressInfo {
  valid: boolean; kind?: ZcashAddressKind; network?: "mainnet" | "testnet";
  shieldedCapable: boolean; memoCapable: boolean; reason?: string;
}
export function validateZcashAddress(addr: string): ZcashAddressInfo {
  const bad = (reason: string): ZcashAddressInfo => ({ valid: false, shieldedCapable: false, memoCapable: false, reason });
  if (!addr || typeof addr !== "string") return bad("empty address");
  const lower = addr.toLowerCase();
  if (lower.startsWith("u1") || lower.startsWith("utest1")) {
    const d = bech32Decode(addr);
    if (!d) return bad("unified address: Bech32m checksum/format invalid (ZIP-316)");
    if (d.encoding !== "bech32m") return bad("unified address must use Bech32m, not Bech32");
    const network = d.hrp === "u" ? "mainnet" : d.hrp === "utest" ? "testnet" : null;
    if (!network) return bad(`unexpected unified HRP "${d.hrp}"`);
    // Full ZIP-316 receiver/F4Jumble decoding is delegated to the wallet;
    // checksum + HRP + length are verified here, honestly scoped.
    if (addr.length < 40) return bad("unified address implausibly short");
    return { valid: true, kind: "unified", network, shieldedCapable: true, memoCapable: true };
  }
  if (lower.startsWith("zs1") || lower.startsWith("ztestsapling1")) {
    const d = bech32Decode(addr);
    if (!d || d.encoding !== "bech32") return bad("sapling address: Bech32 checksum invalid");
    return { valid: true, kind: "sapling", network: d.hrp === "zs" ? "mainnet" : "testnet", shieldedCapable: true, memoCapable: true };
  }
  if (lower.startsWith("tex1") || lower.startsWith("textest1")) {
    const d = bech32Decode(addr);
    if (!d || d.encoding !== "bech32m") return bad("TEX address: Bech32m checksum invalid");
    return { valid: true, kind: "tex", network: d.hrp === "tex" ? "mainnet" : "testnet", shieldedCapable: false, memoCapable: false };
  }
  if (/^[tm][1-9A-HJ-NP-Za-km-z]{34}$/.test(addr)) {
    const payload = base58CheckDecode(addr);
    if (!payload || payload.length !== 22) return bad("transparent address: Base58Check checksum invalid");
    const prefix = payload.subarray(0, 2).toString("hex");
    const kinds: Record<string, [ZcashAddressKind, "mainnet" | "testnet"]> = {
      "1cb8": ["transparent-p2pkh", "mainnet"], "1cbd": ["transparent-p2sh", "mainnet"],
      "1d25": ["transparent-p2pkh", "testnet"], "1cba": ["transparent-p2sh", "testnet"],
    };
    const k = kinds[prefix];
    if (!k) return bad(`transparent address: unknown version bytes ${prefix}`);
    return { valid: true, kind: k[0], network: k[1], shieldedCapable: false, memoCapable: false };
  }
  return bad("unrecognized Zcash address format (Sprout addresses are refused per ZIP-321)");
}

export interface BscAddressInfo { valid: boolean; checksummed?: string; reason?: string }
export function validateBscAddress(addr: string): BscAddressInfo {
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr ?? "")) return { valid: false, reason: "not a 20-byte hex address" };
  const lower = addr.slice(2).toLowerCase();
  const hash = keccak256(Buffer.from(lower, "ascii")).toString("hex");
  let checksummed = "0x";
  for (let i = 0; i < 40; i++) checksummed += parseInt(hash[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
  const isMixed = /[a-f]/.test(addr.slice(2)) && /[A-F]/.test(addr.slice(2));
  if (isMixed && addr !== checksummed) return { valid: false, checksummed, reason: "EIP-55 checksum mismatch — possible typo, refusing" };
  return { valid: true, checksummed };
}
