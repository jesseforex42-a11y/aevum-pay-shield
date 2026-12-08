# DoraHacks Submission Pack — QDay Aevum Builder Challenge #1

## Submission Metadata
- **Project Name**: `AevumPayShield`
- **Tagline**: Scoped Session-Key & ERC-8004-Inspired Autonomous AI Agent Payment Vault for `tUSD8` on QDay Aevum
- **Builder / Team**: AlphaRail Studio (`@jesseforex42-a11y`, `jesseforex42@gmail.com`)
- **Track**: QDay Aevum Builder Challenge #1
- **License**: MIT
- **Repository**: https://github.com/jesseforex42-a11y/aevum-pay-shield
- **Live Interactive dApp (`ethers@6`)**: https://jesseforex42-a11y.github.io/aevum-pay-shield/
- **1080p Demo Video**: https://jesseforex42-a11y.github.io/aevum-pay-shield/aevumpayshield_demo_1080p.mp4
- **Target Network**: QDay Aevum Testnet (`chainId: 44005` / `0xabe5`, RPC: `https://rpc-test.qday.info`, `tUSD8`: `0x456569838f1d43009A91ebA4263147Afd7233483`)

---

## Elevator Pitch (Short Description)
**AevumPayShield** is a non-custodial, multi-owner `tUSD8` payment vault on QDay Aevum that lets treasuries grant **least-privilege scoped session keys** to **ERC-8004-inspired autonomous AI agents**. Every agent key is hard-bounded on-chain by per-transaction spend caps (`maxPerTx`), rolling 24-hour limits (`dailyLimit`), TTL expiration (`expiresAt`), per-epoch recipient whitelists, and a **1-transaction instant Kill-Switch** (`revokeSessionKey` / `emergencyPause`) with immutable `AgentPaymentExecuted` audit receipts.

---

## Live Deployed & Blockscout-Verified Contracts (QDay Aevum Testnet · `44005`)

| Contract | Address | Blockscout Source Verification | Deployment Tx |
|---|---|---|---|
| `AgentIdentityRegistry` (ERC-8004-Inspired) | [`0xC23ff4df7EC12c424Dba5698f95943Fc52cC692D`](https://explorer-test.qday.info/address/0xC23ff4df7EC12c424Dba5698f95943Fc52cC692D) | **Verified** (`v0.8.24+commit.e11b9ed9`, MIT, optimizer 200) | [`0x6c933469...ef8a58a`](https://explorer-test.qday.info/tx/0x6c9334697cd931389c427626e12e2f0ada5d7ed61992e125e2ae71150ef8a58a) (Block `#5171357`) |
| `AevumPayShieldVault` | [`0x8D0819dADDcB60544f7e89C29aB7174EE769fcA0`](https://explorer-test.qday.info/address/0x8D0819dADDcB60544f7e89C29aB7174EE769fcA0) | **Verified** (`v0.8.24+commit.e11b9ed9`, MIT, optimizer 200) | [`0x58fffeec...0927f50`](https://explorer-test.qday.info/tx/0x58fffeec96649a8a2a24acf3c2c6b16838b77138bde15a91d23f407360927f50) (Block `#5171362`) |
| `tUSD8` Official Testnet Stablecoin | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) | Official QDay FiatToken EIP-1967 Proxy (`6` decimals) | Pre-deployed on QDay Aevum |

### Verified Live On-Chain E2E Transactions (`2026-12-08`)
1. **Register Agent #1 (`AevumPayShield E2E Agent`):** [`0xde26ad7f2fe1445a2c00674294f5033c5c7b97158f778773a6aea5807fc3d0d5`](https://explorer-test.qday.info/tx/0xde26ad7f2fe1445a2c00674294f5033c5c7b97158f778773a6aea5807fc3d0d5)
2. **Authorize Vault on Registry (`setVaultAuthorization`):** [`0x3464318ecba8135ac337180af978f0523c79a4fc614f6b48755befca4292af70`](https://explorer-test.qday.info/tx/0x3464318ecba8135ac337180af978f0523c79a4fc614f6b48755befca4292af70)
3. **Fund Ephemeral Session Key Gas (`tQDAY`):** [`0x45f21a01a205d4cbda4fc68ea24c62ee66a8b589d50a7bed27a9720916909277`](https://explorer-test.qday.info/tx/0x45f21a01a205d4cbda4fc68ea24c62ee66a8b589d50a7bed27a9720916909277)
4. **Grant Scoped Session Key (`maxPerTx`, `dailyLimit`, `TTL`, `whitelist`):** [`0xad25ae5404d462a6153e52c8991b2c8b5725abec34280e754bd0db942c341b53`](https://explorer-test.qday.info/tx/0xad25ae5404d462a6153e52c8991b2c8b5725abec34280e754bd0db942c341b53)
5. **1-Tx Kill-Switch Revocation (`revokeSessionKey` for `0xdc37...8C1B`):** [`0x5278655f1eb51689ac0c63d8ec8db4eacd86d764dfa263d54f2846ff5ed34d91`](https://explorer-test.qday.info/tx/0x5278655f1eb51689ac0c63d8ec8db4eacd86d764dfa263d54f2846ff5ed34d91) — followed by verified on-chain revert on post-revocation payment attempt.
6. **Grant Live Active Scoped Session Key (`0x17eA0C7D6b131921515b9cAB36014cDE038D3A75`, `maxPerTx = 0.50 tUSD8`, `dailyLimit = 2.00 tUSD8`, `90d` TTL, whitelisted `0x3F84...8a34`):** [`0x5b514a51dcd9c7f1e9cedc0b2aabf651a505a06c4eb200e22dd63cb40822be3c`](https://explorer-test.qday.info/tx/0x5b514a51dcd9c7f1e9cedc0b2aabf651a505a06c4eb200e22dd63cb40822be3c) (Block `#5175058`) — powers live read-only `eth_call` proofs of `ExceedsPerTxLimit` & `RecipientNotWhitelisted` while preserving revoked key `0xdc37...8C1B` in on-chain history.

---

## Judging Criteria Coverage

1. **QDay Aevum Integration**: Live contracts deployed and source-verified on `chainId 44005` (`0xabe5`), wired directly to `https://rpc-test.qday.info`, `https://explorer-test.qday.info`, and 6-decimal `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`).
2. **Real `ethers@6` Web3 dApp**: On page load, `docs/app.js` (synced identically with `web/app.js`) connects to QDay Aevum via `ethers.JsonRpcProvider` to read live on-chain vault treasury balance, co-owners, registered agents, session policies, and decoded contract event logs with real clickable Blockscout `/tx/` links. Connecting MetaMask (`ethers.BrowserProvider`) enables real signed transactions for every action (`registerAgent`, `setAgentActive`, ERC-20 `approve` + `deposit`, `addOwner`, `grantSessionKey`, `executeAgentPayment`, `revokeSessionKey`, `emergencyPause`/`unpause`), plus live read-only `eth_call` adversarial revert proofs.
3. **Honest Off-Chain Sandbox Mode**: Judges without a funded wallet can toggle **Simulation Mode (Off-Chain Sandbox)** to test all spend caps and prompt-injection blocks locally; every simulated entry is explicitly labeled `SIMULATED (OFF-CHAIN)` with zero fake transaction hashes and zero fake explorer links.
4. **Smart Contract Quality & Security**: Solidity `0.8.24` with custom errors, `ReentrancyGuard`, CEI ordering, SafeERC20-compatible low-level transfer checks, epoch-isolated recipient whitelists, and `8/8` passing Hardhat EVM tests proving both happy paths and 7 adversarial fault-injection vectors.
5. **ERC-8004-Inspired Agent Identity Registry**: `AgentIdentityRegistry.sol` links capability hashes (`keccak256`), metadata URIs, owner governance, global agent kill-switch (`setAgentActive`), and vault-authorized trust score updates (`0–10,000` bps).
6. **Code Hygiene & Zero Secret Exposure**: Dedicated `.env.testnet` (`.gitignore`d, `0600`), 1-command `deploy_aevum.mjs` + `verify_e2e_tx.mjs`, zero secrets committed, and MIT license.

---

## Live `tUSD8` Vault Settlement Status (Honest Verification Note)
- **Live on-chain contract deployment, Blockscout verification, agent registration, vault authorization, session-key grant, 1-tx kill-switch revocation, and live dApp RPC sync are 100% LIVE on QDay Aevum (`44005`).**
- **Pending single manual step for live on-chain `tUSD8` deposit + `executeAgentPayment`:** The deployer wallet (`0x3F8466026921ea4cB52C4b35b9009a587f588a34`) holds `3.976 tQDAY` for gas and `0.0 tUSD8` because `tUSD8` is a permissioned `FiatToken` proxy (`mint()` reverts with `"FiatToken: caller is not a minter"`) and `https://faucet.qday.info` is Cloudflare Turnstile-gated.
- Full `tUSD8` ERC-20 `approve -> deposit -> executeAgentPayment` settlement is proven across `8/8` Hardhat EVM tests and is ready for live testnet execution as soon as `0.5 tUSD8` is transferred/deposited from the Founder's funded wallet (`0xa452...c59`, holding `1 tUSD8`) via the dApp's `Deposit tUSD8` button or `npm run verify:e2e`.
