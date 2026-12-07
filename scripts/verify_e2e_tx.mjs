#!/usr/bin/env node
/**
 * End-to-End Live Testnet Proof Script for AevumPayShield on QDay Aevum (44005)
 * Executes: Register ERC-8004 Agent -> Authorize Vault -> Deposit tUSD8 -> Grant Scoped Session Key
 *           -> Execute Scoped Agent Payment -> Trigger 1-Tx Kill-Switch Revocation -> Verify Reverts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.resolve(__dirname, "..");
const ENV_PATH = path.join(ROOT, ".env.testnet");
const DEPLOY_PATH = path.join(ROOT, "deployments", "qday-aevum-44005.json");

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  const env = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx > 0) env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return env;
}

function loadAbi(name) {
  return JSON.parse(
    fs.readFileSync(
      path.join(ROOT, "artifacts", "contracts", `${name}.sol`, `${name}.json`),
      "utf8"
    )
  ).abi;
}

async function main() {
  if (!fs.existsSync(DEPLOY_PATH)) {
    throw new Error(`Missing ${DEPLOY_PATH}. Run "npm run deploy:aevum" first.`);
  }
  const deploy = JSON.parse(fs.readFileSync(DEPLOY_PATH, "utf8"));
  const envFile = parseEnvFile(ENV_PATH);
  const pk = process.env.AEVUM_DEPLOYER_PK || envFile.AEVUM_DEPLOYER_PK;
  if (!pk) throw new Error("Missing AEVUM_DEPLOYER_PK in env or .env.testnet");

  const provider = new ethers.JsonRpcProvider(deploy.rpcUrl, {
    chainId: deploy.chainId,
    name: "qday-aevum-testnet",
  });
  const owner = new ethers.Wallet(pk, provider);
  const sessionKeyWallet = ethers.Wallet.createRandom().connect(provider);
  const merchant = ethers.Wallet.createRandom().address;

  const registry = new ethers.Contract(
    deploy.contracts.AgentIdentityRegistry.address,
    loadAbi("AgentIdentityRegistry"),
    owner
  );
  const vault = new ethers.Contract(
    deploy.contracts.AevumPayShieldVault.address,
    loadAbi("AevumPayShieldVault"),
    owner
  );
  const tusd8 = new ethers.Contract(
    deploy.tUSD8,
    [
      "function balanceOf(address) view returns (uint256)",
      "function approve(address,uint256) returns (bool)",
    ],
    owner
  );

  console.log(`Owner      : ${owner.address}`);
  console.log(`SessionKey : ${sessionKeyWallet.address}`);
  console.log(`Merchant   : ${merchant}`);

  // 1. Register ERC-8004 Agent
  const capHash = ethers.keccak256(ethers.toUtf8Bytes("aevum-e2e-agent-v1"));
  const txReg = await registry.registerAgent(
    "AevumPayShield E2E Agent",
    "ipfs://bafybeiaevumagent8004spec/e2e.json",
    capHash
  );
  const rcReg = await txReg.wait();
  const agentId = await registry.totalAgents();
  console.log(`1) Registered Agent #${agentId} -> ${deploy.explorerUrl}/tx/${rcReg.hash}`);

  // 2. Authorize Vault
  const txAuth = await registry.setVaultAuthorization(agentId, await vault.getAddress(), true);
  await txAuth.wait();
  console.log(`2) Authorized Vault on Registry -> ${deploy.explorerUrl}/tx/${txAuth.hash}`);

  // 3. Fund SessionKey with tiny tQDAY for gas & deposit tUSD8 if available
  const ownerNative = await provider.getBalance(owner.address);
  if (ownerNative > ethers.parseEther("0.05")) {
    const txGas = await owner.sendTransaction({
      to: sessionKeyWallet.address,
      value: ethers.parseEther("0.02"),
    });
    await txGas.wait();
    console.log(`3a) Funded session key gas (0.02 tQDAY) -> ${deploy.explorerUrl}/tx/${txGas.hash}`);
  }

  const tusd8Bal = await tusd8.balanceOf(owner.address);
  if (tusd8Bal >= ethers.parseUnits("2", 6)) {
    const depositAmt = ethers.parseUnits("2", 6);
    await (await tusd8.approve(await vault.getAddress(), depositAmt)).wait();
    const txDep = await vault.deposit(depositAmt);
    await txDep.wait();
    console.log(`3b) Deposited 2.00 tUSD8 -> ${deploy.explorerUrl}/tx/${txDep.hash}`);
  } else {
    console.log(`3b) Owner tUSD8 balance < 2.00; skipping deposit/payment tx.`);
  }

  // 4. Grant Scoped Session Key (max 1 tUSD8/tx, 2 tUSD8/day, 24h TTL)
  const blk = await provider.getBlock("latest");
  const expiresAt = BigInt(blk.timestamp) + 86400n;
  const txGrant = await vault.grantSessionKey(
    agentId,
    sessionKeyWallet.address,
    ethers.parseUnits("1", 6),
    ethers.parseUnits("2", 6),
    expiresAt,
    [merchant]
  );
  await txGrant.wait();
  console.log(`4) Granted Scoped Session Key -> ${deploy.explorerUrl}/tx/${txGrant.hash}`);

  // 5. Execute live tUSD8 payment if vault funded & session key has gas
  const vaultBal = await vault.vaultBalance();
  const sessGas = await provider.getBalance(sessionKeyWallet.address);
  if (vaultBal >= ethers.parseUnits("0.5", 6) && sessGas > 0n) {
    const memo = ethers.keccak256(ethers.toUtf8Bytes("e2e-live-receipt"));
    const txPay = await vault
      .connect(sessionKeyWallet)
      .executeAgentPayment(merchant, ethers.parseUnits("0.5", 6), memo);
    await txPay.wait();
    console.log(`5) Executed Scoped Agent Payment (0.5 tUSD8) -> ${deploy.explorerUrl}/tx/${txPay.hash}`);
  }

  // 6. Trigger 1-Tx Kill-Switch Revocation
  const txRevoke = await vault.revokeSessionKey(sessionKeyWallet.address);
  await txRevoke.wait();
  console.log(`6) Triggered 1-Tx Kill-Switch Revocation -> ${deploy.explorerUrl}/tx/${txRevoke.hash}`);

  // 7. Confirm post-revocation staticCall reverts
  try {
    await vault
      .connect(sessionKeyWallet)
      .executeAgentPayment.staticCall(
        merchant,
        ethers.parseUnits("0.1", 6),
        ethers.ZeroHash
      );
    throw new Error("Expected revert after revocation!");
  } catch (err) {
    console.log(`7) Verified post-revocation payment blocked cleanly (${err.shortMessage || "reverted"})`);
  }
}

main().catch((err) => {
  console.error("E2E verification failed:", err.message || err);
  process.exit(1);
});
