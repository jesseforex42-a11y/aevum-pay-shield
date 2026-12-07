# AevumPayShield

**Least-Privilege Scoped Session-Key & ERC-8004 Autonomous AI Agent Payment Vault for `tUSD8` on QDay Aevum Testnet**

Built for **DoraHacks — QDay Aevum Builder Challenge #1** by **AlphaRail Studio** (`@jesseforex42-a11y`).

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

## Screenshots (`1580x918`)

- `screenshots/01_vault_overview.png` — Multi-owner `tUSD8` vault + ERC-8004 Agent Registry
- `screenshots/02_session_policy_and_tx.png` — Scoped session-key policy sliders + Prompt-Injection Guard block proof
- `screenshots/03_killswitch_and_audit.png` — 1-Tx Kill-Switch deck + Immutable `AgentPaymentExecuted` audit ledger

## License

MIT — AlphaRail Studio (`@jesseforex42-a11y`, `jesseforex42@gmail.com`).
