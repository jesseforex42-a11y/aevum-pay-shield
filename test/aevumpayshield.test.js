const assert = require("node:assert/strict");
const hre = require("hardhat");
const { ethers } = hre;

const TUSD8 = (n) => ethers.parseUnits(String(n), 6);

async function expectCustomError(txPromise, contract, errorName) {
  let failed = false;
  try {
    const tx = await txPromise;
    if (tx && typeof tx.wait === "function") {
      await tx.wait();
    }
  } catch (err) {
    failed = true;
    const rawData =
      err?.data ||
      err?.error?.data ||
      err?.info?.error?.data ||
      null;
    if (rawData && typeof rawData === "string" && rawData.startsWith("0x")) {
      const parsed = contract.interface.parseError(rawData);
      if (parsed) {
        assert.equal(
          parsed.name,
          errorName,
          `Expected custom error ${errorName}, got ${parsed.name}`
        );
        return parsed;
      }
    }
    const msg = String(err?.message || err);
    assert.ok(
      msg.includes(errorName),
      `Expected error containing "${errorName}", got: ${msg}`
    );
    return null;
  }
  assert.fail(`Expected revert with ${errorName}, but transaction succeeded`);
}

async function advanceTime(seconds) {
  await hre.network.provider.send("evm_increaseTime", [seconds]);
  await hre.network.provider.send("evm_mine", []);
}

describe("AevumPayShield — ERC-8004 + Scoped Session-Key Vault", function () {
  async function deployFixture() {
    const [owner1, owner2, agentSession, merchantA, merchantB, attacker] =
      await ethers.getSigners();

    const MockTUSD8 = await ethers.getContractFactory("MockTUSD8");
    const tusd8 = await MockTUSD8.deploy();
    await tusd8.waitForDeployment();

    const Registry = await ethers.getContractFactory("AgentIdentityRegistry");
    const registry = await Registry.deploy();
    await registry.waitForDeployment();

    const Vault = await ethers.getContractFactory("AevumPayShieldVault");
    const vault = await Vault.deploy(
      await tusd8.getAddress(),
      await registry.getAddress(),
      [owner1.address, owner2.address]
    );
    await vault.waitForDeployment();

    // Mint 10,000 tUSD8 to owner1 and deposit 5,000 tUSD8 into Vault
    await (await tusd8.mint(owner1.address, TUSD8(10000))).wait();
    await (await tusd8.connect(owner1).approve(await vault.getAddress(), TUSD8(5000))).wait();
    await (await vault.connect(owner1).deposit(TUSD8(5000))).wait();

    // Register ERC-8004 Agent #1 owned by owner1 and authorize Vault trust feedback
    const capHash = ethers.keccak256(
      ethers.toUtf8Bytes("aevum-treasury-procurement-agent-v1")
    );
    await (
      await registry
        .connect(owner1)
        .registerAgent(
          "AlphaRail Procurement Agent",
          "ipfs://bafybeiaevumagent8004spec/agent-1.json",
          capHash
        )
    ).wait();
    await (
      await registry
        .connect(owner1)
        .setVaultAuthorization(1, await vault.getAddress(), true)
    ).wait();

    const latestBlock = await ethers.provider.getBlock("latest");
    const expiresAt = BigInt(latestBlock.timestamp) + BigInt(7 * 24 * 3600); // +7 days

    // Grant scoped session key: max 100 tUSD8/tx, 250 tUSD8/day, only merchantA
    await (
      await vault
        .connect(owner1)
        .grantSessionKey(
          1,
          agentSession.address,
          TUSD8(100),
          TUSD8(250),
          expiresAt,
          [merchantA.address]
        )
    ).wait();

    return {
      tusd8,
      registry,
      vault,
      owner1,
      owner2,
      agentSession,
      merchantA,
      merchantB,
      attacker,
      expiresAt,
    };
  }

  it("HAPPY PATH: registers ERC-8004 agent, enforces multi-owner vault, executes scoped tUSD8 payment, emits audit receipt, and resets 24h rolling window", async function () {
    const { tusd8, registry, vault, owner1, owner2, agentSession, merchantA } =
      await deployFixture();

    assert.equal(await vault.ownerCount(), 2n);
    assert.equal(await vault.isOwner(owner1.address), true);
    assert.equal(await vault.isOwner(owner2.address), true);
    assert.equal(await vault.vaultBalance(), TUSD8(5000));

    const agent = await registry.getAgent(1);
    assert.equal(agent.name, "AlphaRail Procurement Agent");
    assert.equal(agent.trustScore, 5000n);
    assert.equal(agent.active, true);

    const memo1 = ethers.keccak256(ethers.toUtf8Bytes("inv-2026-001:gpu-compute"));
    const tx1 = await vault
      .connect(agentSession)
      .executeAgentPayment(merchantA.address, TUSD8(80), memo1);
    const receipt1 = await tx1.wait();

    // Verify AgentPaymentExecuted event emitted with exact fields
    const parsedLog = receipt1.logs
      .map((l) => {
        try {
          return vault.interface.parseLog(l);
        } catch {
          return null;
        }
      })
      .find((e) => e && e.name === "AgentPaymentExecuted");
    assert.ok(parsedLog, "AgentPaymentExecuted event must be emitted");
    assert.equal(parsedLog.args.agentId, 1n);
    assert.equal(parsedLog.args.sessionKey, agentSession.address);
    assert.equal(parsedLog.args.recipient, merchantA.address);
    assert.equal(parsedLog.args.amount, TUSD8(80));
    assert.equal(parsedLog.args.memoHash, memo1);

    assert.equal(await tusd8.balanceOf(merchantA.address), TUSD8(80));
    assert.equal(await vault.vaultBalance(), TUSD8(4920));
    assert.equal(await vault.getRemainingDailyAllowance(agentSession.address), TUSD8(170));

    // Trust score increased by +10 bps via authorized vault signal
    const agentAfter = await registry.getAgent(1);
    assert.equal(agentAfter.trustScore, 5010n);

    // Spend another 90 + 80 = 250 total in same 24h window
    await (
      await vault
        .connect(agentSession)
        .executeAgentPayment(merchantA.address, TUSD8(90), memo1)
    ).wait();
    await (
      await vault
        .connect(agentSession)
        .executeAgentPayment(merchantA.address, TUSD8(80), memo1)
    ).wait();
    assert.equal(await vault.getRemainingDailyAllowance(agentSession.address), 0n);

    // Advance 24 hours + 1 second -> rolling window resets cleanly
    await advanceTime(24 * 3600 + 1);
    assert.equal(await vault.getRemainingDailyAllowance(agentSession.address), TUSD8(250));

    // Second co-owner (owner2) can execute post-reset payment verification or withdraw
    await (
      await vault
        .connect(agentSession)
        .executeAgentPayment(merchantA.address, TUSD8(50), memo1)
    ).wait();
    assert.equal(await tusd8.balanceOf(merchantA.address), TUSD8(300));
    assert.equal(await vault.totalPaymentsExecuted(), 4n);
    assert.equal(await vault.totalVolumeTransferred(), TUSD8(300));

    // Co-owner owner2 can withdraw surplus safely
    await (await vault.connect(owner2).withdraw(owner2.address, TUSD8(200))).wait();
    assert.equal(await tusd8.balanceOf(owner2.address), TUSD8(200));
  });

  it("SECURITY FAULT 1: blocks payment exceeding per-tx spend cap (ExceedsPerTxLimit)", async function () {
    const { vault, agentSession, merchantA } = await deployFixture();
    const memo = ethers.keccak256(ethers.toUtf8Bytes("over-per-tx"));
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(101), memo),
      vault,
      "ExceedsPerTxLimit"
    );
  });

  it("SECURITY FAULT 2: blocks payment exceeding rolling 24h daily cap (ExceedsDailyLimit)", async function () {
    const { vault, agentSession, merchantA } = await deployFixture();
    const memo = ethers.keccak256(ethers.toUtf8Bytes("daily-cap-test"));
    await (await vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(100), memo)).wait();
    await (await vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(100), memo)).wait();
    // Remaining daily is 50; requesting 60 must revert
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(60), memo),
      vault,
      "ExceedsDailyLimit"
    );
  });

  it("SECURITY FAULT 3: blocks payment after session TTL expires (SessionExpired)", async function () {
    const { vault, agentSession, merchantA } = await deployFixture();
    const memo = ethers.keccak256(ethers.toUtf8Bytes("expired-ttl"));
    await advanceTime(7 * 24 * 3600 + 10);
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(10), memo),
      vault,
      "SessionExpired"
    );
  });

  it("SECURITY FAULT 4: blocks payment to non-whitelisted recipient (RecipientNotWhitelisted)", async function () {
    const { vault, agentSession, merchantB, attacker } = await deployFixture();
    const memo = ethers.keccak256(ethers.toUtf8Bytes("prompt-injection-drain"));
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(merchantB.address, TUSD8(10), memo),
      vault,
      "RecipientNotWhitelisted"
    );
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(attacker.address, TUSD8(10), memo),
      vault,
      "RecipientNotWhitelisted"
    );
  });

  it("SECURITY FAULT 5: 1-tx instant Kill-Switch revocation & emergencyPause block all agent payments", async function () {
    const { vault, owner2, agentSession, merchantA } = await deployFixture();
    const memo = ethers.keccak256(ethers.toUtf8Bytes("post-kill-switch"));

    // Co-owner triggers 1-tx instant Kill-Switch on sessionKey
    await (await vault.connect(owner2).revokeSessionKey(agentSession.address)).wait();
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(5), memo),
      vault,
      "SessionRevoked"
    );

    // Re-grant session key, then test global emergencyPause
    const blk = await ethers.provider.getBlock("latest");
    await (
      await vault
        .connect(owner2)
        .grantSessionKey(
          1,
          agentSession.address,
          TUSD8(100),
          TUSD8(250),
          BigInt(blk.timestamp) + 3600n,
          [merchantA.address]
        )
    ).wait();

    await (await vault.connect(owner2).emergencyPause()).wait();
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(5), memo),
      vault,
      "VaultPaused"
    );
  });

  it("SECURITY FAULT 6: blocks non-owner admin actions (NotOwner) and deactivated ERC-8004 agents (AgentNotActive)", async function () {
    const { registry, vault, owner1, agentSession, merchantA, attacker } =
      await deployFixture();
    const memo = ethers.keccak256(ethers.toUtf8Bytes("non-owner-and-deactivated"));

    await expectCustomError(
      vault.connect(attacker).revokeSessionKey(agentSession.address),
      vault,
      "NotOwner"
    );
    await expectCustomError(
      vault.connect(attacker).withdraw(attacker.address, TUSD8(100)),
      vault,
      "NotOwner"
    );
    await expectCustomError(
      vault.connect(attacker).emergencyPause(),
      vault,
      "NotOwner"
    );
    await expectCustomError(
      vault
        .connect(attacker)
        .grantSessionKey(1, attacker.address, TUSD8(10), TUSD8(10), 9999999999n, [
          attacker.address,
        ]),
      vault,
      "NotOwner"
    );

    // Deactivating the agent in ERC-8004 Registry immediately halts vault payments too
    await (await registry.connect(owner1).setAgentActive(1, false)).wait();
    await expectCustomError(
      vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(5), memo),
      vault,
      "AgentNotActive"
    );
  });

  it("SECURITY FAULT 7: blocks reentrancy attack inside token transfer (ReentrancyDetected)", async function () {
    const { tusd8, vault, agentSession, merchantA } = await deployFixture();
    const memo = ethers.keccak256(ethers.toUtf8Bytes("reentrant-payload"));

    // Arm MockTUSD8 to re-enter executeAgentPayment during transfer()
    const reenterData = vault.interface.encodeFunctionData("executeAgentPayment", [
      merchantA.address,
      TUSD8(20),
      memo,
    ]);
    await (
      await tusd8.setReentrancyAttack(await vault.getAddress(), reenterData, true)
    ).wait();

    await (
      await vault.connect(agentSession).executeAgentPayment(merchantA.address, TUSD8(20), memo)
    ).wait();

    // Verify inner re-entrant call was rejected specifically with ReentrancyDetected
    assert.equal(await tusd8.lastReenterSuccess(), false);
    const retData = await tusd8.lastReenterReturnData();
    const parsedErr = vault.interface.parseError(retData);
    assert.ok(parsedErr, "Expected custom error bytes from re-entrant call");
    assert.equal(parsedErr.name, "ReentrancyDetected");

    // Verify only 1 payment (20 tUSD8) settled, NOT 40 tUSD8
    assert.equal(await tusd8.balanceOf(merchantA.address), TUSD8(20));
    assert.equal(await vault.totalPaymentsExecuted(), 1n);
  });
});
