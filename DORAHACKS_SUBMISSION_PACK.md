# DoraHacks Submission Pack — QDay Aevum Builder Challenge #1

## Submission Metadata
- **Project Name**: `AevumPayShield`
- **Tagline**: Scoped Session-Key & ERC-8004 Autonomous AI Agent Payment Vault for `tUSD8` on QDay Aevum
- **Builder / Team**: AlphaRail Studio (`@jesseforex42-a11y`, `jesseforex42@gmail.com`)
- **Track**: QDay Aevum Builder Challenge #1
- **License**: MIT
- **Target Network**: QDay Aevum Testnet (`chainId: 44005` / `0xabe5`, `tUSD8`: `0x456569838f1d43009A91ebA4263147Afd7233483`)

---

## Elevator Pitch (Short Description)
**AevumPayShield** is a non-custodial, multi-owner `tUSD8` payment vault on QDay Aevum that lets treasuries grant **least-privilege scoped session keys** to **ERC-8004 autonomous AI agents**. Every agent key is hard-bounded on-chain by per-transaction spend caps (`maxPerTx`), rolling 24-hour limits (`dailyLimit`), TTL expiration (`expiresAt`), per-epoch recipient whitelists, and a **1-transaction instant Kill-Switch** (`revokeSessionKey` / `emergencyPause`) with immutable `AgentPaymentExecuted` audit receipts.

---

## Judging Criteria Coverage

1. **QDay Aevum Integration**: Native support for `chainId 44005` (`0xabe5`), `https://rpc-test.qday.info`, `https://explorer-test.qday.info`, and 6-decimal `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`).
2. **Smart Contract Quality & Security**: Solidity `0.8.24` with custom errors, `ReentrancyGuard`, CEI ordering, SafeERC20-compatible low-level transfer checks, epoch-isolated recipient whitelists, and 8/8 passing Hardhat EVM tests proving both happy paths and 7 adversarial fault-injection vectors.
3. **ERC-8004 Agent Identity Alignment**: `AgentIdentityRegistry.sol` links capability hashes, metadata URIs, owner governance, global agent kill-switch (`setAgentActive`), and vault-authorized trust score updates (`0–10,000` bps).
4. **User Experience & Demo Readiness**: Static `web/` dashboard (GitHub Pages-ready) with one-click **Live Simulation Mode** (zero wallet setup required for judges) and **Testnet Wallet Mode (44005)** via MetaMask/EIP-1193.
5. **Auditability & Observability**: Real-time `AgentPaymentExecuted` receipt ledger with `memoHash` verification, QDay Explorer links, and JSON audit log export.
6. **Code Hygiene & Zero Secret Exposure**: Dedicated `.env.testnet` (`.gitignore`d, `0600`), 1-command `deploy_aevum.mjs` + `verify_e2e_tx.mjs`, and MIT license.
7. **Documentation**: Full architecture Mermaid diagram, threat model table, quickstart commands, and verified `1580x918` screenshots.

---

## Testnet Deployment Status Note (Honest Verification)
- Dedicated testnet deployer public address generated in `.env.testnet`: `0x3F8466026921ea4cB52C4b35b9009a587f588a34`
- Live RPC probe to `https://rpc-test.qday.info` (`chainId: 44005`) succeeded (`0xabe5`); deployer balance is `0.0 tQDAY` / `0.0 tUSD8` because `https://faucet.qday.info` is gated by **Cloudflare Turnstile** (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`).
- Once a human claims `tQDAY` + `tUSD8` from `https://faucet.qday.info` for `0x3F8466026921ea4cB52C4b35b9009a587f588a34`, run:
  ```bash
  npm run deploy:aevum && npm run verify:e2e
  ```
  This deploys both contracts live to QDay Aevum (`44005`), saves `deployments/qday-aevum-44005.json`, and updates `web/contracts-config.js` automatically.
