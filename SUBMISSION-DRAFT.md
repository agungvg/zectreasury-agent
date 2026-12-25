# Submission draft — ZecTreasury Agent (Shielded Labs × NoirWallet, $10k)

4 links (repo+website live 2026-12-25):
- Codebase: https://github.com/agungvg/zectreasury-agent
- App website: https://zectreasury-agent.vercel.app
- X introduction: <X post URL>
- Video pitch: <video URL> (local: docs/demo.mp4)

## Description (≤300 chars)
ZecTreasury Agent funds fresh BNB Chain agent wallets from shielded ZEC:
policy caps over MCP/CLI/web, Noir Wallet send params, hash-bound memo,
bucket+delay payout. Shielded leg proven on Zcash testnet (Ironwood).

## Evidence to cite
- Testnet faucet 0.125 TAZ tx
  42a3cba4fba84e44bf5e0b943cfeb9bca4560f3d77fb68aa5c99fe9acd3de3ce
  (block 4,781,710)
- Ironwood shielded self-send 0.01 TAZ, memo "ZecTreasury demo", tx
  874d42c004b46988107699176b9d48f9342aeed1c7ffbad06bcb1de1058248ff
  (block 4,781,719) — amount/recipient encrypted on explorer
- examples/testnet-evidence.json · evidence/demo-run.json · POC-REPORT.md
- Honest scope: testnet self-send via Zkool, not Noir extension mainnet;
  solver payout leg = documented roadmap.

## X thread draft
1/ Agents on BNB Chain shouldn't be funded in public. ZecTreasury Agent
funds fresh BSC wallets from shielded ZEC — policy caps enforced over
MCP, Noir Wallet approval, hash-bound memo, bucket+delay payout.
2/ Shielded leg proven on Zcash testnet: Ironwood send confirmed, amount
+ recipient encrypted on the explorer. Evidence + code: <links>
