import { createInterface } from "node:readline";
import { validateZcashAddress, validateBscAddress } from "./address.js";
import { DEFAULT_POLICY, Ledger, policyCheck, createIntent, makeQuote, simulateLifecycle, type IntentRequest } from "./core.js";
import { fetchLive } from "./live.js";

/** MCP stdio server (JSON-RPC 2.0). Dry-run tools only: no keys, no signing. */
const ledger = new Ledger();
const TOOLS = [
  { name: "validate_address", description: "Validate a Zcash (unified/sapling/transparent/TEX, real checksums) or BSC (EIP-55) address",
    inputSchema: { type: "object", properties: { address: { type: "string" }, chain: { type: "string", enum: ["zcash", "bsc"] } }, required: ["address", "chain"] } },
  { name: "quote_funding", description: "Estimate BNB/USDT payout for shielded ZEC amount at live prices (estimate, not locked)",
    inputSchema: { type: "object", properties: { amountZec: { type: "string" }, payoutAsset: { type: "string", enum: ["BNB", "USDT"] } }, required: ["amountZec", "payoutAsset"] } },
  { name: "policy_check", description: "Check a funding intent against agent policy (caps, allowlist, shielded-only) without creating it",
    inputSchema: { type: "object", properties: { intakeZcashAddress: { type: "string" }, bscRecipient: { type: "string" }, amountZec: { type: "string" }, payoutAsset: { type: "string" }, fundingSource: { type: "string" } }, required: ["intakeZcashAddress", "bscRecipient", "amountZec", "payoutAsset", "fundingSource"] } },
  { name: "create_intent", description: "Create policy-checked dry-run intent: ZIP-321 URI + Noir SDK send params. Never sends funds.",
    inputSchema: { type: "object", properties: { intakeZcashAddress: { type: "string" }, bscRecipient: { type: "string" }, amountZec: { type: "string" }, payoutAsset: { type: "string" }, fundingSource: { type: "string" } }, required: ["intakeZcashAddress", "bscRecipient", "amountZec", "payoutAsset", "fundingSource"] } },
  { name: "live_status", description: "Live ZEC/BNB prices + BSC block/chainId from public keyless sources",
    inputSchema: { type: "object", properties: {} } },
];
async function callTool(name: string, args: any): Promise<unknown> {
  switch (name) {
    case "validate_address":
      return args.chain === "bsc" ? validateBscAddress(args.address) : validateZcashAddress(args.address);
    case "live_status": return fetchLive();
    case "quote_funding": {
      const live = await fetchLive();
      if (live.zecUsd === null || live.bnbUsd === null)
        return { error: "live price unavailable", errors: live.errors, quote: null };
      return makeQuote(args.amountZec, args.payoutAsset, live.zecUsd, live.bnbUsd, 50, live.priceSource);
    }
    case "policy_check": return policyCheck(args as IntentRequest, DEFAULT_POLICY, ledger);
    case "create_intent": {
      const live = await fetchLive();
      const quote = live.zecUsd !== null && live.bnbUsd !== null
        ? makeQuote(args.amountZec, args.payoutAsset, live.zecUsd, live.bnbUsd, 50, live.priceSource) : null;
      const intent = createIntent(args as IntentRequest, DEFAULT_POLICY, ledger, quote);
      return { intent, lifecycle: simulateLifecycle(intent) };
    }
    default: throw new Error(`unknown tool ${name}`);
  }
}
export async function runMcp(): Promise<void> {
  const rl = createInterface({ input: process.stdin });
  for await (const line of rl) {
    if (!line.trim()) continue;
    let msg: any;
    try { msg = JSON.parse(line); } catch { continue; }
    const reply = (result: unknown) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result }) + "\n");
    try {
      if (msg.method === "initialize") reply({ protocolVersion: "2024-11-05", capabilities: { tools: {} },
        serverInfo: { name: "zec-treasury-agent", version: "0.1.0" } });
      else if (msg.method === "tools/list") reply({ tools: TOOLS });
      else if (msg.method === "tools/call") {
        const out = await callTool(msg.params.name, msg.params.arguments ?? {});
        reply({ content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      } else if (msg.id !== undefined) reply({});
    } catch (e) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id,
        error: { code: -32000, message: (e as Error).message } }) + "\n");
    }
  }
}
