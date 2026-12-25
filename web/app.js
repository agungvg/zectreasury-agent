const $ = (id) => document.getElementById(id);
let prices = null;
async function live() {
  try {
    const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=zcash,binancecoin&vs_currencies=usd");
    const j = await r.json();
    prices = { zec: j.zcash.usd, bnb: j.binancecoin.usd };
    $("zec").textContent = "$" + prices.zec.toLocaleString();
    $("bnb").textContent = "$" + prices.bnb.toLocaleString();
  } catch {
    // Last verified snapshot (evidence/demo-run.json, 2026-12-25T01:39Z) —
    // labeled stale, never presented as live.
    prices = { zec: 803.8, bnb: 463.42 };
    $("zec").textContent = "$803.80*"; $("bnb").textContent = "$463.42*";
    $("src").textContent = "*Snapshot 2026-12-25 01:39 UTC (live fetch unavailable in this browser). CLI/MCP fetch live.";
  }
  try {
    const r = await fetch("https://bsc-dataseed.bnbchain.org", { method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }) });
    const j = await r.json();
    $("block").textContent = parseInt(j.result, 16).toLocaleString();
    if (prices) $("src").textContent = "Live: CoinGecko public API + BSC public RPC, " + new Date().toLocaleTimeString();
  } catch { $("block").textContent = "141,322,039*"; }
  $("noir").textContent = window.noirwallet ? "detected" : "not installed";
}
$("quote").onclick = () => {
  const amt = parseFloat($("amt").value), asset = $("asset").value, bsc = $("bsc").value.trim();
  if (!prices) return $("out").textContent = "Live price unavailable — no estimate shown.";
  if (!(amt > 0)) return $("out").textContent = "Enter a positive ZEC amount.";
  if (amt > 0.5) return $("out").textContent = "POLICY BLOCK: exceeds 0.5 ZEC per-intent cap.";
  if (!/^0x[0-9a-fA-F]{40}$/.test(bsc)) return $("out").textContent = "POLICY BLOCK: BSC recipient is not a 20-byte address (full EIP-55 check runs in CLI/MCP).";
  const net = amt * prices.zec * 0.995;
  const payout = asset === "USDT" ? net.toFixed(2) + " USDT" : (net / prices.bnb).toFixed(6) + " BNB";
  $("out").textContent =
`DRY-RUN INTENT — no funds move
${amt} ZEC (shielded) → est. ${payout} on BNB Chain (50 bps solver fee, estimate not locked)
Recipient: ${bsc}
Next real step: approve in Noir Wallet via @noir-wallet/sdk
  wallet.zcash.sendTransaction({ to: <solver intake UA>, amount: "${amt}", memo: "zt1:<hash-bound>", fundingSource: "shielded" })`;
};
$("connect").onclick = async () => {
  if (!window.noirwallet?.zcash) return $("out").textContent =
    "Noir Wallet extension not detected. Install it, then connect — this page never asks for keys or seed phrases.";
  try {
    const c = await window.noirwallet.zcash.connect();
    $("out").textContent = "Connected. Shielded address: " + (c.shielded ?? "(hidden)") +
      "\nBalances/sends stay inside the wallet approval flow.";
  } catch (e) { $("out").textContent = "Connect declined/failed: " + e.message; }
};
live();
