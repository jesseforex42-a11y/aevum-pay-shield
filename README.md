# AevumPayShield

**Least-Privilege Scoped Session-Key & ERC-8004-Inspired Autonomous AI Agent Payment Vault for `tUSD8` on QDay Aevum Testnet**

Built for **DoraHacks — QDay Aevum Builder Challenge #1** by **AlphaRail Studio** (`@jesseforex42-a11y`).

## Judge-Ready Proof Links (Live on QDay Aevum Testnet `44005`)

| Proof Surface | Live URL / Verification |
|---|---|
| **Live Web3 dApp (`ethers@6` + Live RPC)** | https://jesseforex42-a11y.github.io/aevum-pay-shield/ |
| **Verified `AevumPayShieldVault` Contract** | https://explorer-test.qday.info/address/0x8D0819dADDcB60544f7e89C29aB7174EE769fcA0 (`is_verified: true`) |
| **Verified `AgentIdentityRegistry` Contract** | https://explorer-test.qday.info/address/0xC23ff4df7EC12c424Dba5698f95943Fc52cC692D (`is_verified: true`) |
| **Live Active Session Key Tx (`#5175058`)** | https://explorer-test.qday.info/tx/0x5b514a51dcd9c7f1e9cedc0b2aabf651a505a06c4eb200e22dd63cb40822be3c |
| **Live 1-Tx Kill-Switch Revocation Tx** | https://explorer-test.qday.info/tx/0x5278655f1eb51689ac0c63d8ec8db4eacd86d764dfa263d54f2846ff5ed34d91 |
| **1080p Demo Video (`MP4`)** | https://jesseforex42-a11y.github.io/aevum-pay-shield/aevumpayshield_demo_1080p.mp4 |
| **1-Command Test Suite** | `npm install && npm test` (`8/8` Hardhat security & reentrancy tests passing in ~1s) |

---

## Problem Statement

Autonomous AI agents increasingly execute real on-chain payments for API credits, GPU compute, and oracle data. Granting an AI agent raw custody of a treasury EOA or unlimited ERC-20 `approve()` allowance exposes the treasury to catastrophic losses from **prompt injection**, **hallucinated parameters**, or **session key leakage**.

**AevumPayShield** solves this by decoupling **Treasury Custody** (Multi-Owner Vault) from **Agent Execution Authority** (Scoped Session Keys) and **Agent Identity/Reputation** (ERC-8004-style On-Chain Registry).

---

## Architecture

```mermaid
flowchart LR
    Owner["Treasury Co-Owners<br/>(Multi-Owner EOA / Multisig)"] -->|Deposit tUSD8 & Grant Scoped Key| Vault["AevumPayShieldVault.sol<br/>(ReentrancyGuard + SafeERC20)"]
    Owner -->|Register & Toggle Active| Registry["AgentIdentityRegistry.sol<br/>(ERC-8004 Metadata + Trust Score)"]
    Agent["Autonomous AI Agent<br/>(Scoped Session Key)"] -->|executeAgentPayment(recipient, amount, memoHash)| Vault
    Vault -->|Verify isAgentActive & Record +10bps Trust| Registry
    Vault -->|Enforce maxPerTx, 24h Rolling Cap, TTL, Whitelist| Token["tUSD8 Stablecoin<br/>0x4565...3483 (6 dec)"]
    Token -->|Settled Payment| Merchant["Whitelisted Recipient"]
    Vault -->|Emit AgentPaymentExecuted| Audit["On-Chain Audit Ledger & Explorer"]
    Owner -->|1-Tx revokeSessionKey / emergencyPause| Vault
```

---

## Core Smart Contracts (Solidity `0.8.24`)

1. **[AgentIdentityRegistry.sol](contracts/AgentIdentityRegistry.sol)** (ERC-8004-Inspired Registry)
   - Registers autonomous AI agents with `metadataURI`, `capabilityHash`, `owner`, `active` status, and bounded `trustScore` (`0–10,000` bps, starting at `5,000`).
   - Allows agent owners to authorize specific vaults (`setVaultAuthorization`) to emit positive/negative trust signals on settled receipts.
   - Globally deactivating an agent (`setAgentActive(agentId, false)`) immediately halts all linked session keys across vaults.

2. **[AevumPayShieldVault.sol](contracts/AevumPayShieldVault.sol)** (Multi-Owner `tUSD8` Payment Vault)
   - **Multi-Owner Governance**: Co-owners (`addOwner`, `removeOwner`, cannot remove last owner) deposit/withdraw `tUSD8` and manage policies.
   - **Scoped Session Keys (`grantSessionKey`)**:
     - `maxPerTx`: Maximum `tUSD8` per single transaction.
     - `dailyLimit`: Rolling 24-hour spend cap (`windowStart` + `1 days` auto-reset).
     - `expiresAt`: Hard TTL expiration timestamp.
     - `allowedRecipients`: Per-epoch recipient whitelist (epoch bumping prevents stale whitelist entries on key rotation).
   - **1-Tx Instant Kill-Switch**: Any co-owner can call `revokeSessionKey(sessionKey)` or global `emergencyPause()` in a single transaction.
   - **Security Guards**: Custom `nonReentrant` guard (`ReentrancyDetected`), Checks-Effects-Interactions (CEI) ordering, low-level `SafeTransfer` handling both boolean and void ERC-20 returns, and explicit custom errors.
   - **Immutable Audit Receipts**: Emits `AgentPaymentExecuted(agentId, sessionKey, recipient, amount, memoHash, timestamp)`.

---

## Security Threat Model

| Attack / Failure Vector | Mitigation in `AevumPayShieldVault.sol` | Verified Revert / Guard |
|---|---|---|
| Prompt injection tricks agent into oversized single transfer | `amount > policy.maxPerTx` check | `ExceedsPerTxLimit` |
| Runaway agent loops small txs to drain treasury | Rolling 24h `spentInWindow + amount > dailyLimit` | `ExceedsDailyLimit` |
| Prompt injection swaps payout to attacker address | Per-epoch `_recipientAllowed[key][epoch][recipient]` | `RecipientNotWhitelisted` |
| Stale session key reused after engagement ends | `block.timestamp > policy.expiresAt` | `SessionExpired` |
| Compromised agent key discovered mid-operation | 1-tx `revokeSessionKey` / `emergencyPause` / `setAgentActive(false)` | `SessionRevoked` / `VaultPaused` / `AgentNotActive` |
| Malicious ERC-20 token re-enters vault during transfer | `nonReentrant` mutex + CEI state update before transfer | `ReentrancyDetected` |
| Unauthorized caller attempts admin withdrawal or grant | `onlyOwner` modifier | `NotOwner` |

---

## Network Configuration (QDay Aevum Testnet)

- **Network Name**: QDay Aevum Testnet
- **Chain ID**: `44005` (`0xabe5`)
- **RPC URL**: `https://rpc-test.qday.info`
- **Block Explorer**: `https://explorer-test.qday.info`
- **Faucet**: `https://faucet.qday.info` (Cloudflare Turnstile-gated)
- **Test Stablecoin (`tUSD8`)**: `0x456569838f1d43009A91ebA4263147Afd7233483` (`6` decimals)

---

## Quickstart: Compile, Test, Deploy & Run Dashboard

```bash
# 1. Install dependencies (inside build directory)
npm install

# 2. Compile Solidity 0.8.24 contracts
npm run compile

# 3. Run full automated EVM security + happy-path test suite (8 tests)
npm test

# 4. Initialize dedicated testnet deployer wallet (.env.testnet, gitignored)
npm run deploy:init

# 5. Claim tQDAY + tUSD8 for the printed public address at https://faucet.qday.info
# 6. Deploy AgentIdentityRegistry + AevumPayShieldVault to QDay Aevum (44005)
npm run deploy:aevum

# 7. Run live E2E on-chain verification (Register -> Grant -> Pay -> Kill-Switch)
npm run verify:e2e

# 8. Serve the interactive Web Dashboard (or deploy web/ to GitHub Pages)
npx http-server web -p 8080
```

---

## Live Deployment & Verification on QDay Aevum Testnet (`Chain ID 44005`)

- **Interactive Live `ethers@6` dApp:** https://jesseforex42-a11y.github.io/aevum-pay-shield/
  - Automatically syncs live QDay Aevum (`44005`) state (`vaultBalance`, `totalAgents`, `totalPaymentsExecuted`, `totalVolumeTransferred`, `getOwners`, `getSessionKeys`, `paused`, `getAgent`, and real decoded on-chain contract event logs) on page load via `ethers.JsonRpcProvider`.
  - Supports MetaMask (`ethers.BrowserProvider`) signed on-chain transactions for all Vault & Registry actions (including ERC-20 `allowance` -> `approve` -> `deposit`), live read-only `eth_call` adversarial revert verification, and an explicitly labeled off-chain **Simulation Mode (Off-Chain Sandbox)** with zero fake hashes or links.
- **1080p Demo Video:** https://jesseforex42-a11y.github.io/aevum-pay-shield/aevumpayshield_demo_1080p.mp4
- **Network RPC:** `https://rpc-test.qday.info` (`chainId: 44005`)
- **Official `tUSD8` Stablecoin:** [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) (EIP-1967 FiatToken proxy, `6` decimals)
- **`AgentIdentityRegistry` (ERC-8004-Inspired — Blockscout Verified):** [`0xC23ff4df7EC12c424Dba5698f95943Fc52cC692D`](https://explorer-test.qday.info/address/0xC23ff4df7EC12c424Dba5698f95943Fc52cC692D) ([Deploy Tx](https://explorer-test.qday.info/tx/0x6c9334697cd931389c427626e12e2f0ada5d7ed61992e125e2ae71150ef8a58a) · Block `#5171357`)
- **`AevumPayShieldVault` (Blockscout Verified):** [`0x8D0819dADDcB60544f7e89C29aB7174EE769fcA0`](https://explorer-test.qday.info/address/0x8D0819dADDcB60544f7e89C29aB7174EE769fcA0) ([Deploy Tx](https://explorer-test.qday.info/tx/0x58fffeec96649a8a2a24acf3c2c6b16838b77138bde15a91d23f407360927f50) · Block `#5171362`)

### Verified Live On-Chain E2E Transactions (`2026-12-08`)
1. **Register Agent #1 (`AevumPayShield E2E Agent`):** [`0xde26ad7f...7fc3d0d5`](https://explorer-test.qday.info/tx/0xde26ad7f2fe1445a2c00674294f5033c5c7b97158f778773a6aea5807fc3d0d5)
2. **Authorize Vault on Registry:** [`0x3464318e...4292af70`](https://explorer-test.qday.info/tx/0x3464318ecba8135ac337180af978f0523c79a4fc614f6b48755befca4292af70)
3. **Fund Ephemeral Session Key Gas:** [`0x45f21a01...16909277`](https://explorer-test.qday.info/tx/0x45f21a01a205d4cbda4fc68ea24c62ee66a8b589d50a7bed27a9720916909277)
4. **Grant Scoped Session Key (`maxPerTx`, `dailyLimit`, `TTL`, `whitelist`):** [`0xad25ae54...2c341b53`](https://explorer-test.qday.info/tx/0xad25ae5404d462a6153e52c8991b2c8b5725abec34280e754bd0db942c341b53)
5. **1-Tx Kill-Switch Revocation (E2E Key `0xdc37...8C1B`):** [`0x5278655f...ed34d91`](https://explorer-test.qday.info/tx/0x5278655f1eb51689ac0c63d8ec8db4eacd86d764dfa263d54f2846ff5ed34d91) + Verified post-revocation payment attempt cleanly reverted on-chain!
6. **Grant Live Active Demo Session Key (`0x17eA...3A75`, `0.5 tUSD8/tx`, `2.0 tUSD8/day`, 90d TTL):** [`0x5b514a51...22be3c`](https://explorer-test.qday.info/tx/0x5b514a51dcd9c7f1e9cedc0b2aabf651a505a06c4eb200e22dd63cb40822be3c) (Block `#5175058`) — enables live zero-gas `eth_call` verification of `ExceedsPerTxLimit` and `RecipientNotWhitelisted` directly from the dApp while keeping revoked key `0xdc37...8C1B` visible in on-chain history!

> **Live `tUSD8` Vault Settlement Status:** Deployer `0x3F8466026921ea4cB52C4b35b9009a587f588a34` holds `3.976 tQDAY` and `0.0 tUSD8` (`tUSD8.mint` is minter-restricted and `faucet.qday.info` is Turnstile-gated). Full `tUSD8` deposit + `executeAgentPayment` settlement is proven across `8/8` Hardhat tests and awaits `0.5 tUSD8` deposited from Founder's funded wallet (`0xa452...c59`, holding `1 tUSD8`).

---

## Screenshots (`1580x918`)

- `screenshots/01_vault_overview.png` — Multi-owner `tUSD8` vault + ERC-8004 Agent Registry
- `screenshots/02_session_policy_and_tx.png` — Scoped session-key policy sliders + Prompt-Injection Guard block proof
- `screenshots/03_killswitch_and_audit.png` — 1-Tx Kill-Switch deck + Immutable `AgentPaymentExecuted` audit ledger

## License

MIT — AlphaRail Studio (`@jesseforex42-a11y`, `jesseforex42@gmail.com`).
