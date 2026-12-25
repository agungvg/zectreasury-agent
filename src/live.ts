/** Live public data, keyless. Failures degrade to named nulls, never invented. */
export interface LiveSnapshot {
  zecUsd: number | null; bnbUsd: number | null; priceSource: string;
  bscBlock: number | null; bscChainId: number | null; rpcSource: string;
  fetchedAt: string; errors: string[];
}
const BSC_RPCS = ["https://bsc-dataseed.bnbchain.org", "https://bsc-dataseed1.defibit.io", "https://bsc-rpc.publicnode.com"];
export async function fetchLive(timeoutMs = 8000): Promise<LiveSnapshot> {
  const errors: string[] = [];
  let zecUsd: number | null = null, bnbUsd: number | null = null;
  try {
    const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=zcash,binancecoin&vs_currencies=usd",
      { signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) throw new Error(`CoinGecko HTTP ${r.status}`);
    const j = await r.json() as any;
    zecUsd = j?.zcash?.usd ?? null; bnbUsd = j?.binancecoin?.usd ?? null;
  } catch (e) { errors.push(`price: ${(e as Error).message}`); }
  let bscBlock: number | null = null, bscChainId: number | null = null, rpcSource = "none";
  for (const rpc of BSC_RPCS) {
    try {
      const call = async (method: string) => {
        const r = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [] }),
          signal: AbortSignal.timeout(timeoutMs) });
        const j = await r.json() as any;
        if (!j.result) throw new Error(`${method} no result`);
        return parseInt(j.result, 16);
      };
      bscChainId = await call("eth_chainId");
      bscBlock = await call("eth_blockNumber");
      rpcSource = rpc;
      break;
    } catch (e) { errors.push(`${rpc}: ${(e as Error).message}`); }
  }
  if (bscChainId !== null && bscChainId !== 56) errors.push(`unexpected chainId ${bscChainId}, expected 56`);
  return { zecUsd, bnbUsd, priceSource: "CoinGecko public API", bscBlock, bscChainId,
    rpcSource, fetchedAt: new Date().toISOString(), errors };
}
