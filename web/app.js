(() => {
  "use strict";

  const CFG = window.AEVUM_CONFIG || {
    chainId: 44005,
    chainIdHex: "0xabe5",
    chainName: "QDay Aevum Testnet",
    rpcUrl: "https://rpc-test.qday.info",
    explorerUrl: "https://explorer-test.qday.info",
    faucetUrl: "https://faucet.qday.info",
    tUSD8: "0x456569838f1d43009A91ebA4263147Afd7233483",
    deployBlock: 5171357,
    registryAddress: null,
    vaultAddress: null,
    tusd8Abi: [
      "function balanceOf(address owner) view returns (uint256)",
      "function allowance(address owner, address spender) view returns (uint256)",
      "function approve(address spender, uint256 amount) returns (bool)",
      "function decimals() view returns (uint8)",
      "function symbol() view returns (string)",
    ],
    registryAbi: [],
    vaultAbi: [],
  };

  const HAS_ETHERS = typeof window.ethers !== "undefined";
  const ZERO_HASH = "0x" + "0".repeat(64);
  const DEFAULT_SIM_OWNERS = [
    "0x3F8466026921ea4cB52C4b35b9009a587f588a34",
    "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  ];

  // Helpers
  const $ = (id) => document.getElementById(id);
  const shortAddr = (a) => (a && a.length > 12 ? `${a.slice(0, 6)}...${a.slice(-4)}` : a || "—");
  const fmtTime = (ts) => {
    if (!ts || Number.isNaN(Number(ts))) return "—";
    return new Date(Number(ts) * 1000).toISOString().replace("T", " ").slice(0, 19);
  };
  const escapeHtml = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function keccakUtf8(text) {
    const val = String(text ?? "");
    if (HAS_ETHERS && window.ethers.keccak256 && window.ethers.toUtf8Bytes) {
      return window.ethers.keccak256(window.ethers.toUtf8Bytes(val));
    }
    return ZERO_HASH;
  }

  function isValidAddr(addr) {
    const clean = (addr || "").trim();
    if (HAS_ETHERS && window.ethers.isAddress) {
      return window.ethers.isAddress(clean);
    }
    return /^0x[a-fA-F0-9]{40}$/.test(clean);
  }

  function fmtUSD(n) {
    const sym = app.tokenSymbol || "tUSD8";
    return `${Number(n || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    })} ${sym}`;
  }

  function explorerTxLink(txHash, label) {
    if (!txHash || !/^0x[a-fA-F0-9]{64}$/.test(txHash)) return "—";
    return `<a class="mono" href="${CFG.explorerUrl}/tx/${txHash}" target="_blank" rel="noreferrer">${escapeHtml(
      label || shortAddr(txHash)
    )} ↗</a>`;
  }

  function explorerAddrLink(addr, label) {
    if (!addr || !isValidAddr(addr)) return escapeHtml(addr || "—");
    return `<a class="mono" href="${CFG.explorerUrl}/address/${addr}" target="_blank" rel="noreferrer">${escapeHtml(
      label || shortAddr(addr)
    )} ↗</a>`;
  }

  function showBanner(elId, ok, html) {
    const el = $(elId);
    if (!el) return;
    el.className = `feedback-banner show ${ok ? "ok" : "err"}`;
    el.innerHTML = html;
  }

  function clearBanners() {
    ["overviewFeedback", "policyFeedback", "execFeedback"].forEach((id) => {
      const el = $(id);
      if (el) {
        el.className = "feedback-banner";
        el.innerHTML = "";
      }
    });
  }

  // Build initial off-chain sandbox dataset (strictly marked isSimulated: true, onChain: false, txHash: null)
  function createSimState() {
    const now = Math.floor(Date.now() / 1000);
    return {
      paused: false,
      simNow: now,
      vaultBalance: 5000.0,
      totalPaymentsExecuted: 1,
      totalVolumeTransferred: 80.0,
      owners: [...DEFAULT_SIM_OWNERS],
      agents: [
        {
          agentId: 1,
          name: "AlphaRail Procurement Agent (Sandbox)",
          owner: DEFAULT_SIM_OWNERS[0],
          metadataURI: "ipfs://bafybeiaevumagent8004spec/agent-1.json",
          capabilityHash: keccakUtf8("settlement:tUSD8;scope:cloud-gpu-and-rpc"),
          trustScore: 5010,
          active: true,
        },
        {
          agentId: 2,
          name: "QDay Market Data Oracle (Sandbox)",
          owner: DEFAULT_SIM_OWNERS[1],
          metadataURI: "ipfs://bafybeiaevumagent8004spec/agent-2.json",
          capabilityHash: keccakUtf8("settlement:tUSD8;scope:oracle-feeds"),
          trustScore: 5000,
          active: true,
        },
      ],
      sessions: [
        {
          sessionKey: "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904",
          agentId: 1,
          maxPerTx: 100,
          dailyLimit: 250,
          spentInWindow: 80,
          windowStart: now - 1800,
          expiresAt: now + 7 * 86400,
          allowedRecipients: [
            "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
            "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
          ],
          active: true,
        },
        {
          sessionKey: "0xC44B918eD39f01a8B2196A02e7C5A817E0921F71",
          agentId: 2,
          maxPerTx: 40,
          dailyLimit: 120,
          spentInWindow: 0,
          windowStart: now - 900,
          expiresAt: now + 86400,
          allowedRecipients: ["0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"],
          active: true,
        },
      ],
      auditLogs: [
        {
          timestamp: now - 1400,
          status: "SETTLED",
          event: "AgentPaymentExecuted",
          agentId: 1,
          sessionKey: "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904",
          recipient: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
          amount: 80.0,
          memoHash: keccakUtf8("sandbox-inv-001:gpu-inference"),
          txHash: null,
          onChain: false,
          isSimulated: true,
        },
        {
          timestamp: now - 920,
          status: "BLOCKED",
          event: "RecipientNotWhitelisted",
          agentId: 1,
          sessionKey: "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904",
          recipient: "0xDEAD00000000000000000000000000000000BEEF",
          amount: 25.0,
          memoHash: keccakUtf8("sandbox-attack:exfiltrate"),
          txHash: null,
          onChain: false,
          isSimulated: true,
        },
        {
          timestamp: now - 410,
          status: "BLOCKED",
          event: "ExceedsPerTxLimit",
          agentId: 1,
          sessionKey: "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904",
          recipient: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
          amount: 175.0,
          memoHash: keccakUtf8("sandbox-attack:overspend"),
          txHash: null,
          onChain: false,
          isSimulated: true,
        },
      ],
    };
  }

  const app = {
    mode: "live", // "live" | "sim"
    tokenDecimals: 6,
    tokenSymbol: "tUSD8",
    readProvider: null,
    browserProvider: null,
    signer: null,
    walletAddress: null,
    walletNativeBal: null,
    walletTokenBal: null,
    chainIdConnected: null,
    syncing: false,
    lastSyncBlock: null,
    lastSyncError: null,
    registryIface: null,
    vaultIface: null,
    liveState: {
      paused: false,
      vaultBalance: 0,
      totalAgents: 0,
      totalPaymentsExecuted: 0,
      totalVolumeTransferred: 0,
      owners: [],
      agents: [],
      sessions: [],
      auditLogs: [],
    },
    simState: createSimState(),
  };

  function currentState() {
    return app.mode === "live" ? app.liveState : app.simState;
  }

  function initReadProvider() {
    if (!HAS_ETHERS) return null;
    if (!app.readProvider) {
      app.readProvider = new window.ethers.JsonRpcProvider(CFG.rpcUrl, {
        chainId: CFG.chainId,
        name: "qday-aevum-testnet",
      });
    }
    if (!app.registryIface && CFG.registryAbi?.length) {
      app.registryIface = new window.ethers.Interface(CFG.registryAbi);
    }
    if (!app.vaultIface && CFG.vaultAbi?.length) {
      app.vaultIface = new window.ethers.Interface(CFG.vaultAbi);
    }
    return app.readProvider;
  }

  function decodeContractError(err) {
    const data =
      err?.data ||
      err?.error?.data ||
      err?.info?.error?.data ||
      err?.revert?.data ||
      null;
    if (data && typeof data === "string" && data.startsWith("0x") && data.length >= 10) {
      for (const iface of [app.vaultIface, app.registryIface]) {
        if (!iface) continue;
        try {
          const parsed = iface.parseError(data);
          if (parsed) {
            const args = parsed.args?.length ? `(${Array.from(parsed.args).map(String).join(", ")})` : "";
            return { name: parsed.name, detail: `${parsed.name}${args}` };
          }
        } catch (_) {
          // try next interface
        }
      }
    }
    if (err?.reason) return { name: "ContractRevert", detail: err.reason };
    if (err?.shortMessage) return { name: "RpcError", detail: err.shortMessage };
    return { name: "TxError", detail: err?.message || String(err) };
  }

  function parseLogToAuditRow(contractKind, rawLog, blockTsMap) {
    const iface = contractKind === "vault" ? app.vaultIface : app.registryIface;
    if (!iface) return null;
    const topics = (rawLog.topics || []).filter(Boolean);
    if (!topics.length) return null;

    let parsed;
    try {
      parsed = iface.parseLog({ topics, data: rawLog.data || "0x" });
    } catch (_) {
      return null;
    }
    if (!parsed) return null;

    const txHash = rawLog.transaction_hash || rawLog.transactionHash || rawLog.tx_hash || null;
    const blockNum = Number(rawLog.block_number ?? rawLog.blockNumber ?? 0);
    const blockTs = blockTsMap.get(blockNum) || Math.floor(Date.now() / 1000);
    const dec = app.tokenDecimals;
    const formatAmt = (bn) => Number(window.ethers.formatUnits(bn ?? 0n, dec));

    const row = {
      timestamp: blockTs,
      blockNumber: blockNum,
      logIndex: Number(rawLog.index ?? rawLog.logIndex ?? 0),
      status: "ON-CHAIN",
      event: parsed.name,
      agentId: 0,
      sessionKey: "—",
      recipient: "—",
      amount: 0,
      memoHash: ZERO_HASH,
      txHash,
      onChain: true,
      isSimulated: false,
    };

    switch (parsed.name) {
      case "AgentRegistered":
        row.status = "GRANTED";
        row.agentId = Number(parsed.args.agentId);
        row.sessionKey = "REGISTRY";
        row.recipient = parsed.args.owner;
        row.memoHash = parsed.args.capabilityHash;
        row.timestamp = Number(parsed.args.registeredAt) || blockTs;
        break;
      case "AgentStatusChanged":
        row.status = parsed.args.active ? "GRANTED" : "REVOKED";
        row.agentId = Number(parsed.args.agentId);
        row.sessionKey = "REGISTRY";
        break;
      case "VaultAuthorizationUpdated":
        row.status = parsed.args.authorized ? "GRANTED" : "REVOKED";
        row.agentId = Number(parsed.args.agentId);
        row.sessionKey = "AUTH";
        row.recipient = parsed.args.vault;
        break;
      case "TrustSignalRecorded":
        row.status = Number(parsed.args.delta) >= 0 ? "SETTLED" : "BLOCKED";
        row.agentId = Number(parsed.args.agentId);
        row.sessionKey = parsed.args.reporter;
        row.memoHash = parsed.args.evidenceHash;
        break;
      case "VaultDeposited":
        row.status = "SETTLED";
        row.sessionKey = parsed.args.depositor;
        row.recipient = CFG.vaultAddress;
        row.amount = formatAmt(parsed.args.amount);
        break;
      case "VaultWithdrawn":
        row.status = "SETTLED";
        row.sessionKey = parsed.args.authorizedBy;
        row.recipient = parsed.args.to;
        row.amount = formatAmt(parsed.args.amount);
        break;
      case "SessionKeyGranted":
        row.status = "GRANTED";
        row.agentId = Number(parsed.args.agentId);
        row.sessionKey = parsed.args.sessionKey;
        row.recipient = parsed.args.allowedRecipients?.[0] || parsed.args.grantedBy;
        row.amount = formatAmt(parsed.args.dailyLimit);
        break;
      case "SessionKeyRevoked":
        row.status = "REVOKED";
        row.agentId = Number(parsed.args.agentId);
        row.sessionKey = parsed.args.sessionKey;
        row.recipient = parsed.args.revokedBy;
        row.timestamp = Number(parsed.args.timestamp) || blockTs;
        break;
      case "AgentPaymentExecuted":
        row.status = "SETTLED";
        row.agentId = Number(parsed.args.agentId);
        row.sessionKey = parsed.args.sessionKey;
        row.recipient = parsed.args.recipient;
        row.amount = formatAmt(parsed.args.amount);
        row.memoHash = parsed.args.memoHash;
        row.timestamp = Number(parsed.args.timestamp) || blockTs;
        break;
      case "EmergencyPauseSet":
        row.status = parsed.args.paused ? "REVOKED" : "GRANTED";
        row.sessionKey = "ALL_KEYS";
        row.recipient = parsed.args.triggeredBy;
        break;
      case "OwnerAdded":
        row.status = "GRANTED";
        row.sessionKey = parsed.args.addedBy;
        row.recipient = parsed.args.newOwner;
        break;
      case "OwnerRemoved":
        row.status = "REVOKED";
        row.sessionKey = parsed.args.removedBy;
        row.recipient = parsed.args.removedOwner;
        break;
      default:
        break;
    }
    return row;
  }

  async function fetchContractLogs(address, kind, provider, latestBlock) {
    // Primary: Blockscout v2 CORS-enabled address logs API (covers full history without 1000-block RPC cap)
    try {
      const resp = await fetch(`${CFG.explorerUrl}/api/v2/addresses/${address}/logs`);
      if (resp.ok) {
        const json = await resp.json();
        if (Array.isArray(json.items)) {
          return json.items.map((item) => ({ kind, raw: item }));
        }
      }
    } catch (_) {
      // Fallback to bounded RPC getLogs (QDay RPC enforces max range: 1000 blocks)
    }

    const logs = [];
    const windows = [];
    const deployBlock = Number(CFG.deployBlock || 0);
    if (deployBlock > 0 && latestBlock >= deployBlock) {
      windows.push([deployBlock, Math.min(latestBlock, deployBlock + 900)]);
    }
    if (latestBlock > 0) {
      const recentStart = Math.max(0, latestBlock - 900);
      if (!windows.length || recentStart > windows[0][1]) {
        windows.push([recentStart, latestBlock]);
      }
    }
    for (const [fromBlock, toBlock] of windows) {
      try {
        const chunk = await provider.getLogs({ address, fromBlock, toBlock });
        chunk.forEach((raw) => logs.push({ kind, raw }));
      } catch (_) {
        // ignore window errors
      }
    }
    return logs;
  }

  async function syncOnChainState() {
    if (!HAS_ETHERS) {
      app.lastSyncError = "ethers@6 failed to load from CDN.";
      renderAll();
      return;
    }
    if (!CFG.registryAddress || !CFG.vaultAddress) {
      app.lastSyncError = "Contract addresses missing in contracts-config.js.";
      renderAll();
      return;
    }

    app.syncing = true;
    app.lastSyncError = null;
    updateStatusPill();

    try {
      const provider = initReadProvider();
      const registry = new window.ethers.Contract(CFG.registryAddress, CFG.registryAbi, provider);
      const vault = new window.ethers.Contract(CFG.vaultAddress, CFG.vaultAbi, provider);
      const tusd8 = new window.ethers.Contract(CFG.tUSD8, CFG.tusd8Abi, provider);

      const [
        blockNumber,
        decimalsRaw,
        symbolRaw,
        vaultBalRaw,
        totalAgentsRaw,
        totalPaymentsRaw,
        totalVolumeRaw,
        pausedRaw,
        ownersRaw,
        sessionKeysRaw,
      ] = await Promise.all([
        provider.getBlockNumber(),
        tusd8.decimals().catch(() => 6),
        tusd8.symbol().catch(() => "tUSD8"),
        vault.vaultBalance(),
        registry.totalAgents(),
        vault.totalPaymentsExecuted(),
        vault.totalVolumeTransferred(),
        vault.paused(),
        vault.getOwners(),
        vault.getSessionKeys(),
      ]);

      app.lastSyncBlock = Number(blockNumber);
      app.tokenDecimals = Number(decimalsRaw);
      app.tokenSymbol = String(symbolRaw || "tUSD8");

      const totalAgentsNum = Number(totalAgentsRaw);
      const agentPromises = [];
      for (let i = 1; i <= totalAgentsNum; i++) {
        agentPromises.push(registry.getAgent(i));
      }
      const rawAgents = await Promise.all(agentPromises);
      const agents = rawAgents.map((a) => ({
        agentId: Number(a.agentId),
        owner: a.owner,
        name: a.name,
        metadataURI: a.metadataURI,
        capabilityHash: a.capabilityHash,
        trustScore: Number(a.trustScore),
        registeredAt: Number(a.registeredAt),
        active: Boolean(a.active),
      }));

      const sessionKeys = Array.from(sessionKeysRaw || []);
      const sessionPromises = sessionKeys.map(async (sk) => {
        const [pol, recs, remRaw] = await Promise.all([
          vault.getSessionPolicy(sk),
          vault.getAllowedRecipients(sk),
          vault.getRemainingDailyAllowance(sk),
        ]);
        return {
          sessionKey: sk,
          agentId: Number(pol.agentId),
          maxPerTx: Number(window.ethers.formatUnits(pol.maxPerTx, app.tokenDecimals)),
          dailyLimit: Number(window.ethers.formatUnits(pol.dailyLimit, app.tokenDecimals)),
          spentInWindow: Number(window.ethers.formatUnits(pol.spentInWindow, app.tokenDecimals)),
          remainingDailyOnChain: Number(window.ethers.formatUnits(remRaw, app.tokenDecimals)),
          windowStart: Number(pol.windowStart),
          expiresAt: Number(pol.expiresAt),
          epoch: Number(pol.epoch),
          allowedRecipients: Array.from(recs || []),
          active: Boolean(pol.active),
        };
      });
      const sessions = (await Promise.all(sessionPromises)).sort(
        (a, b) => Number(b.active) - Number(a.active) || b.expiresAt - a.expiresAt
      );

      // Fetch real on-chain logs for both contracts
      const [regRawLogs, vaultRawLogs] = await Promise.all([
        fetchContractLogs(CFG.registryAddress, "registry", provider, blockNumber),
        fetchContractLogs(CFG.vaultAddress, "vault", provider, blockNumber),
      ]);
      const combinedRaw = [...regRawLogs, ...vaultRawLogs];

      // Resolve unique block timestamps
      const uniqueBlocks = [
        ...new Set(
          combinedRaw
            .map((x) => Number(x.raw.block_number ?? x.raw.blockNumber ?? 0))
            .filter((b) => b > 0)
        ),
      ];
      const blockTsMap = new Map();
      await Promise.all(
        uniqueBlocks.map(async (bn) => {
          try {
            const blk = await provider.getBlock(bn);
            if (blk?.timestamp) blockTsMap.set(bn, Number(blk.timestamp));
          } catch (_) {
            // ignore
          }
        })
      );

      const seenLogKeys = new Set();
      const auditLogs = [];
      for (const item of combinedRaw) {
        const row = parseLogToAuditRow(item.kind, item.raw, blockTsMap);
        if (!row) continue;
        const dedupKey = `${row.txHash}:${row.logIndex}:${row.event}`;
        if (seenLogKeys.has(dedupKey)) continue;
        seenLogKeys.add(dedupKey);
        auditLogs.push(row);
      }
      auditLogs.sort((a, b) => (b.blockNumber || 0) - (a.blockNumber || 0) || (b.timestamp || 0) - (a.timestamp || 0));

      // Also sync connected wallet balances if present
      if (app.walletAddress) {
        const [natBal, tokBal] = await Promise.all([
          provider.getBalance(app.walletAddress).catch(() => null),
          tusd8.balanceOf(app.walletAddress).catch(() => null),
        ]);
        app.walletNativeBal = natBal !== null ? Number(window.ethers.formatEther(natBal)) : null;
        app.walletTokenBal = tokBal !== null ? Number(window.ethers.formatUnits(tokBal, app.tokenDecimals)) : null;
      }

      app.liveState = {
        paused: Boolean(pausedRaw),
        vaultBalance: Number(window.ethers.formatUnits(vaultBalRaw, app.tokenDecimals)),
        totalAgents: totalAgentsNum,
        totalPaymentsExecuted: Number(totalPaymentsRaw),
        totalVolumeTransferred: Number(window.ethers.formatUnits(totalVolumeRaw, app.tokenDecimals)),
        owners: Array.from(ownersRaw || []),
        agents,
        sessions,
        auditLogs,
      };
    } catch (err) {
      const decErr = decodeContractError(err);
      app.lastSyncError = decErr.detail;
    } finally {
      app.syncing = false;
      renderAll();
    }
  }

  // Remaining daily allowance helper
  function getRemainingDaily(session) {
    if (app.mode === "live" && typeof session.remainingDailyOnChain === "number") {
      return session.remainingDailyOnChain;
    }
    const now = app.mode === "sim" ? app.simState.simNow : Math.floor(Date.now() / 1000);
    if (!session.active || now > session.expiresAt) return 0;
    if (now >= session.windowStart + 86400) return session.dailyLimit;
    return Math.max(0, session.dailyLimit - session.spentInWindow);
  }

  // Off-chain Simulation Mode guarded execution engine (1:1 invariant mirror, strictly NO fake tx hashes)
  function executePaymentInSandbox(sessionKey, recipient, amount, memoText) {
    const sState = app.simState;
    const policy = sState.sessions.find((s) => s.sessionKey.toLowerCase() === sessionKey.toLowerCase());
    const memoHash = keccakUtf8(`sim:${memoText}:${sState.simNow}`);
    const agent = policy ? sState.agents.find((a) => a.agentId === policy.agentId) : null;

    const recordBlocked = (errorName, reason) => {
      sState.auditLogs.unshift({
        timestamp: sState.simNow,
        status: "BLOCKED",
        event: errorName,
        agentId: policy ? policy.agentId : 0,
        sessionKey,
        recipient,
        amount,
        memoHash,
        txHash: null,
        onChain: false,
        isSimulated: true,
      });
      renderAll();
      return { ok: false, errorName, reason };
    };

    if (sState.paused) return recordBlocked("VaultPaused", "Vault emergency pause is active.");
    if (!policy) return recordBlocked("InvalidSessionKey", "Session key has no policy registered.");
    if (!policy.active) return recordBlocked("SessionRevoked", "Session key was revoked via 1-tx Kill-Switch.");
    if (sState.simNow > policy.expiresAt) return recordBlocked("SessionExpired", "Session TTL has expired.");
    if (!agent || !agent.active) return recordBlocked("AgentNotActive", "Agent identity is deactivated.");
    if (!isValidAddr(recipient)) return recordBlocked("ZeroAddress", "Invalid recipient address.");
    if (!(amount > 0)) return recordBlocked("ZeroAmount", "Amount must be > 0.");

    const whitelisted = policy.allowedRecipients.some((r) => r.toLowerCase() === recipient.toLowerCase());
    if (!whitelisted) {
      return recordBlocked(
        "RecipientNotWhitelisted",
        `Blocked drain attempt: ${shortAddr(recipient)} is not in session key whitelist.`
      );
    }
    if (amount > policy.maxPerTx) {
      return recordBlocked(
        "ExceedsPerTxLimit",
        `Requested ${fmtUSD(amount)} exceeds maxPerTx cap of ${fmtUSD(policy.maxPerTx)}.`
      );
    }
    if (sState.simNow >= policy.windowStart + 86400) {
      policy.windowStart = sState.simNow;
      policy.spentInWindow = 0;
    }
    const remaining = policy.dailyLimit - policy.spentInWindow;
    if (amount > remaining) {
      return recordBlocked(
        "ExceedsDailyLimit",
        `Requested ${fmtUSD(amount)} exceeds remaining 24h allowance of ${fmtUSD(remaining)}.`
      );
    }
    if (sState.vaultBalance < amount) {
      return recordBlocked("InsufficientVaultBalance", "Vault tUSD8 treasury balance insufficient.");
    }

    policy.spentInWindow += amount;
    sState.vaultBalance -= amount;
    sState.totalPaymentsExecuted += 1;
    sState.totalVolumeTransferred += amount;
    agent.trustScore = Math.min(10000, agent.trustScore + 10);

    sState.auditLogs.unshift({
      timestamp: sState.simNow,
      status: "SETTLED",
      event: "AgentPaymentExecuted",
      agentId: agent.agentId,
      sessionKey,
      recipient,
      amount,
      memoHash,
      txHash: null,
      onChain: false,
      isSimulated: true,
    });
    renderAll();
    return { ok: true, memoHash, agent };
  }

  // Real Wallet Connection (ethers@6 BrowserProvider -> QDay Aevum 44005)
  async function connectTestnetWallet() {
    if (!HAS_ETHERS) {
      showBanner("overviewFeedback", false, "ethers@6 library did not load. Check network access to CDN.");
      return null;
    }
    if (!window.ethereum) {
      showBanner(
        "overviewFeedback",
        false,
        `No EIP-1193 wallet (MetaMask) detected. You are currently viewing <strong>real QDay 44005 read-only RPC state</strong>; install MetaMask to sign transactions or switch to <strong>Simulation Mode (Off-Chain Sandbox)</strong>.`
      );
      return null;
    }
    try {
      await window.ethereum.request({ method: "eth_requestAccounts" });
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: CFG.chainIdHex }],
        });
      } catch (switchErr) {
        if (switchErr.code === 4902) {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: CFG.chainIdHex,
                chainName: CFG.chainName,
                rpcUrls: [CFG.rpcUrl],
                nativeCurrency: { name: "tQDAY", symbol: "tQDAY", decimals: 18 },
                blockExplorerUrls: [CFG.explorerUrl],
              },
            ],
          });
        } else {
          throw switchErr;
        }
      }

      app.browserProvider = new window.ethers.BrowserProvider(window.ethereum);
      const net = await app.browserProvider.getNetwork();
      app.chainIdConnected = Number(net.chainId);
      if (app.chainIdConnected !== CFG.chainId) {
        showBanner(
          "overviewFeedback",
          false,
          `Connected to wrong network (chainId ${app.chainIdConnected}). Please switch MetaMask to <strong>QDay Aevum Testnet (44005)</strong>.`
        );
        return null;
      }

      app.signer = await app.browserProvider.getSigner();
      app.walletAddress = await app.signer.getAddress();

      if (!window.__aevumWalletListenersBound && window.ethereum.on) {
        window.__aevumWalletListenersBound = true;
        window.ethereum.on("accountsChanged", async (accs) => {
          if (!accs || !accs.length) {
            app.walletAddress = null;
            app.signer = null;
            app.walletNativeBal = null;
            app.walletTokenBal = null;
            renderAll();
          } else {
            await connectTestnetWallet();
          }
        });
        window.ethereum.on("chainChanged", () => {
          syncOnChainState();
        });
      }

      showBanner(
        "overviewFeedback",
        true,
        `Connected wallet <span class="mono">${shortAddr(app.walletAddress)}</span> on <strong>QDay Aevum Testnet (44005)</strong>.`
      );
      await syncOnChainState();
      return app.signer;
    } catch (err) {
      const decErr = decodeContractError(err);
      showBanner("overviewFeedback", false, `Wallet connection failed: ${escapeHtml(decErr.detail)}`);
      return null;
    }
  }

  async function requireLiveSigner(feedbackElId) {
    if (!app.signer) {
      const signer = await connectTestnetWallet();
      if (!signer) {
        showBanner(
          feedbackElId,
          false,
          "Connect a QDay Aevum (44005) MetaMask wallet first to sign on-chain transactions, or switch to Simulation Mode (Off-Chain Sandbox)."
        );
        return null;
      }
    }
    const net = await app.browserProvider.getNetwork();
    if (Number(net.chainId) !== CFG.chainId) {
      showBanner(
        feedbackElId,
        false,
        `Wallet is on chainId ${Number(net.chainId)}. Switch to QDay Aevum Testnet (${CFG.chainId}) and try again.`
      );
      return null;
    }
    return app.signer;
  }

  function getSignedContracts(signer) {
    return {
      registry: new window.ethers.Contract(CFG.registryAddress, CFG.registryAbi, signer),
      vault: new window.ethers.Contract(CFG.vaultAddress, CFG.vaultAbi, signer),
      tusd8: new window.ethers.Contract(CFG.tUSD8, CFG.tusd8Abi, signer),
    };
  }

  async function sendAndConfirmTx(feedbackElId, label, txPromiseFn) {
    try {
      showBanner(feedbackElId, true, `<strong>${escapeHtml(label)}</strong> · Awaiting wallet signature on QDay 44005...`);
      const tx = await txPromiseFn();
      showBanner(
        feedbackElId,
        true,
        `<strong>${escapeHtml(label)}</strong> · Broadcasted! Confirming on-chain: ${explorerTxLink(tx.hash)}`
      );
      const receipt = await tx.wait();
      await syncOnChainState();
      showBanner(
        feedbackElId,
        true,
        `<strong>${escapeHtml(label)} Confirmed</strong> (block #${receipt.blockNumber}) · ${explorerTxLink(receipt.hash)}`
      );
      return receipt;
    } catch (err) {
      const decErr = decodeContractError(err);
      showBanner(
        feedbackElId,
        false,
        `<strong>${escapeHtml(label)} Reverted (${escapeHtml(decErr.name)})</strong> · ${escapeHtml(decErr.detail)}`
      );
      return null;
    }
  }

  // Rendering
  function updateStatusPill() {
    const pill = $("modeStatusPill");
    if (!pill) return;
    if (app.mode === "sim") {
      pill.className = "pill pill-sim";
      pill.innerHTML = `<span class="dot"></span>SIMULATION (OFF-CHAIN SANDBOX)`;
      return;
    }
    pill.className = "pill pill-live";
    if (app.syncing) {
      pill.innerHTML = `<span class="dot"></span>QDAY 44005 · SYNCING RPC...`;
    } else if (app.lastSyncError) {
      pill.className = "pill pill-paused";
      pill.innerHTML = `<span class="dot"></span>RPC ERROR · RETRY SYNC`;
    } else if (app.walletAddress) {
      pill.innerHTML = `<span class="dot"></span>QDAY 44005 · ${shortAddr(app.walletAddress)}`;
    } else {
      const blk = app.lastSyncBlock ? `BLK #${app.lastSyncBlock.toLocaleString()}` : "LIVE RPC";
      pill.innerHTML = `<span class="dot"></span>QDAY 44005 · ${blk} (READ-ONLY)`;
    }
  }

  function pickPreferredSession() {
    const st = currentState();
    const selectedKey = $("execSessionSelect")?.value;
    const selected = st.sessions.find((x) => x.sessionKey === selectedKey);
    if (selected && selected.active) return selected;
    return st.sessions.find((x) => x.active) || selected || st.sessions[0] || null;
  }

  function renderHeaderAndKpis() {
    const st = currentState();
    const isLive = app.mode === "live";
    const primarySession = st.sessions.find((s) => s.active) || st.sessions[0];
    const remaining = primarySession ? getRemainingDaily(primarySession) : 0;
    const activeAgents = st.agents.filter((a) => a.active).length;
    const topAgent = st.agents[0];

    updateStatusPill();
    $("btnConnectWallet").style.display = isLive ? "inline-flex" : "none";
    $("btnConnectWallet").textContent = app.walletAddress
      ? `Wallet: ${shortAddr(app.walletAddress)}`
      : "Connect MetaMask";
    $("btnAdvance24h").style.display = isLive ? "none" : "inline-flex";

    $("kpiTokenBadge").textContent = `${app.tokenDecimals} Decimals`;
    $("kpiVaultBal").textContent = fmtUSD(st.vaultBalance);
    $("kpiVaultSub").innerHTML = isLive
      ? `Token <span class="mono">${shortAddr(CFG.tUSD8)}</span> · Live QDay 44005 RPC`
      : `Off-chain sandbox balance · Not real tUSD8`;

    $("kpiAgentsCount").textContent = `${activeAgents} / ${st.agents.length} Active`;
    $("kpiTrustBadge").textContent = `${(topAgent?.trustScore ?? 5000).toLocaleString()} bps Trust`;

    const stEl = $("kpiSessionStatus");
    if (primarySession) {
      $("kpiDailyRemaining").textContent = `${remaining.toFixed(2)} / ${primarySession.dailyLimit.toFixed(2)} ${app.tokenSymbol}`;
      $("kpiSessionSub").textContent = `Rolling 24h cap · Max ${primarySession.maxPerTx.toFixed(2)} ${app.tokenSymbol}/tx`;
      if (st.paused) {
        stEl.className = "badge badge-danger";
        stEl.textContent = "Vault Paused";
      } else if (!primarySession.active) {
        stEl.className = "badge badge-danger";
        stEl.textContent = "Key Revoked";
      } else {
        stEl.className = "badge badge-ok";
        stEl.textContent = "Active Key";
      }
    } else {
      $("kpiDailyRemaining").textContent = `0.00 / 0.00 ${app.tokenSymbol}`;
      $("kpiSessionSub").textContent = "No session keys registered yet";
      stEl.className = "badge badge-warn";
      stEl.textContent = "None";
    }

    const modeBadge = $("kpiModeAuditBadge");
    if (isLive) {
      modeBadge.className = "badge badge-ok";
      modeBadge.textContent = "On-Chain RPC";
      $("kpiReceiptsCount").textContent = `${st.totalPaymentsExecuted} Settled · ${fmtUSD(st.totalVolumeTransferred)}`;
      $("kpiReceiptsSub").innerHTML = `${st.auditLogs.length} verified on-chain events indexed from QDay 44005`;
      $("auditLedgerSub").textContent =
        "Live on-chain QDay 44005 contract events decoded via ethers@6 with clickable Blockscout transaction proofs";
      $("attackSubText").innerHTML =
        'Runs real read-only <span class="mono">eth_call</span> against QDay 44005 to decode deterministic EVM custom error reverts (0 gas)';
    } else {
      modeBadge.className = "badge badge-warn";
      modeBadge.textContent = "Off-Chain Sandbox";
      const simSettled = st.auditLogs.filter((l) => l.status === "SETTLED").length;
      const simBlocked = st.auditLogs.filter((l) => l.status === "BLOCKED").length;
      $("kpiReceiptsCount").textContent = `${simSettled} Sim Settled · ${simBlocked} Blocked`;
      $("kpiReceiptsSub").textContent = "Off-chain sandbox ledger — zero live transactions";
      $("auditLedgerSub").textContent =
        "Off-chain Simulation Mode sandbox events — clearly marked SIMULATED (OFF-CHAIN) with no explorer links";
      $("attackSubText").textContent =
        "Off-chain invariant sandbox mirroring AevumPayShieldVault.sol custom revert rules";
    }

    $("tabBadgeAgents").textContent = String(st.agents.length);
    $("tabBadgeKeys").textContent = String(st.sessions.filter((s) => s.active).length);
    $("tabBadgeAudit").textContent = String(st.auditLogs.length);

    $("pauseBadge").style.display = st.paused ? "inline-flex" : "none";
    $("btnHeaderPause").textContent = st.paused ? "Unpause Vault" : "Emergency Pause";
    $("btnTogglePauseDeck").textContent = st.paused
      ? "Lift Global Emergency Pause"
      : "Trigger Global Emergency Pause";

    $("vaultAddrLabel").innerHTML = isLive && CFG.vaultAddress
      ? `${explorerAddrLink(CFG.vaultAddress)} <span class="badge badge-ok" style="margin-left:6px;">Verified</span>`
      : `Off-Chain Sandbox Vault`;
    $("registryAddrLabel").innerHTML = isLive && CFG.registryAddress
      ? `${explorerAddrLink(CFG.registryAddress)} <span class="badge badge-ok" style="margin-left:6px;">Verified</span>`
      : `Off-Chain Sandbox Registry`;

    $("networkStatusLabel").textContent = isLive
      ? `QDay Aevum Testnet (44005 / 0xabe5)${app.lastSyncBlock ? ` · Block #${app.lastSyncBlock.toLocaleString()}` : ""}`
      : "Off-Chain Local Simulation Sandbox (No RPC writes)";

    const balRow = $("walletBalancesRow");
    if (isLive && app.walletAddress) {
      balRow.style.display = "flex";
      const tq = app.walletNativeBal !== null ? `${app.walletNativeBal.toFixed(4)} tQDAY` : "—";
      const tu = app.walletTokenBal !== null ? fmtUSD(app.walletTokenBal) : "—";
      $("walletBalancesLabel").textContent = `${tq} · ${tu}`;
    } else {
      balRow.style.display = "none";
    }
  }

  function renderOverview() {
    const st = currentState();
    const isLive = app.mode === "live";

    $("ownerCountLabel").textContent = String(st.owners.length);
    $("ownersList").innerHTML = st.owners.length
      ? st.owners
          .map((o, i) =>
            isLive
              ? `<span class="chip">Owner #${i + 1}: ${explorerAddrLink(o)}</span>`
              : `<span class="chip">Owner #${i + 1}: ${shortAddr(o)}</span>`
          )
          .join("")
      : `<span class="chip">Syncing owners...</span>`;

    if (!st.agents.length) {
      $("agentsList").innerHTML = `<div class="item-box" style="color:var(--text-muted);">No agents found${
        isLive ? " on QDay 44005 yet" : ""
      }. Register an agent on the left to begin.</div>`;
      return;
    }

    $("agentsList").innerHTML = st.agents
      .map((a) => {
        const trustPct = Math.round((a.trustScore / 10000) * 100);
        return `
          <div class="item-box">
            <div class="item-top">
              <div>
                <strong>#${a.agentId} · ${escapeHtml(a.name)}</strong>
                <div class="mono" style="font-size:11.5px; color:var(--text-muted);">Owner: ${
                  isLive ? explorerAddrLink(a.owner) : shortAddr(a.owner)
                } · ${escapeHtml(a.metadataURI)}</div>
              </div>
              <div style="display:flex; gap:8px; align-items:center;">
                <span class="badge ${a.active ? "badge-ok" : "badge-danger"}">${a.active ? "ACTIVE" : "DEACTIVATED"}</span>
                <button class="btn btn-sm ${a.active ? "btn-danger" : "btn-emerald"}" data-toggle-agent="${a.agentId}" type="button">
                  ${a.active ? "Deactivate" : "Reactivate"}
                </button>
              </div>
            </div>
            <div class="kv-row" style="padding:4px 0;">
              <span class="kv-k">Capability Hash</span>
              <span class="mono" style="font-size:11.5px;">${shortAddr(a.capabilityHash)}</span>
            </div>
            <div class="kv-row" style="padding:4px 0;">
              <span class="kv-k">Agent Trust Score</span>
              <span class="mono" style="color:var(--cyan);">${a.trustScore.toLocaleString()} / 10,000 bps (${trustPct}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${trustPct}%;"></div>
            </div>
          </div>
        `;
      })
      .join("");

    document.querySelectorAll("[data-toggle-agent]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-toggle-agent"));
        const ag = currentState().agents.find((x) => x.agentId === id);
        if (!ag) return;

        if (app.mode === "live") {
          const signer = await requireLiveSigner("overviewFeedback");
          if (!signer) return;
          const { registry } = getSignedContracts(signer);
          await sendAndConfirmTx("overviewFeedback", `setAgentActive(#${id}, ${!ag.active})`, () =>
            registry.setAgentActive(id, !ag.active)
          );
          return;
        }

        ag.active = !ag.active;
        app.simState.auditLogs.unshift({
          timestamp: app.simState.simNow,
          status: ag.active ? "GRANTED" : "REVOKED",
          event: "AgentStatusChanged",
          agentId: ag.agentId,
          sessionKey: "REGISTRY",
          recipient: ag.owner,
          amount: 0,
          memoHash: ag.capabilityHash,
          txHash: null,
          onChain: false,
          isSimulated: true,
        });
        renderAll();
      });
    });
  }

  function renderPolicySelectors() {
    const st = currentState();
    $("policyAgentSelect").innerHTML = st.agents.length
      ? st.agents
          .map(
            (a) =>
              `<option value="${a.agentId}">Agent #${a.agentId} — ${escapeHtml(a.name)} (${
                a.active ? "Active" : "Paused"
              })</option>`
          )
          .join("")
      : `<option value="">No registered agents</option>`;

    $("execSessionSelect").innerHTML = st.sessions.length
      ? st.sessions
          .map((s) => {
            const rem = getRemainingDaily(s);
            const tag = !s.active ? "REVOKED" : `${rem.toFixed(2)} ${app.tokenSymbol} left`;
            return `<option value="${s.sessionKey}">${shortAddr(s.sessionKey)} · Agent #${s.agentId} (${tag})</option>`;
          })
          .join("")
      : `<option value="">No session keys granted</option>`;
  }

  function renderKillSwitchDeck() {
    const st = currentState();
    const isLive = app.mode === "live";
    const now = isLive ? Math.floor(Date.now() / 1000) : app.simState.simNow;

    if (!st.sessions.length) {
      $("sessionKeysDeck").innerHTML = `<div class="item-box" style="color:var(--text-muted);">No scoped session keys found${
        isLive ? " on QDay 44005" : ""
      }. Mint one in Tab 2.</div>`;
      return;
    }

    $("sessionKeysDeck").innerHTML = st.sessions
      .map((s) => {
        const rem = getRemainingDaily(s);
        const usedPct =
          s.dailyLimit > 0 ? Math.min(100, Math.round(((s.dailyLimit - rem) / s.dailyLimit) * 100)) : 100;
        const ttlHours = Math.max(0, Math.round((s.expiresAt - now) / 3600));
        const ag = st.agents.find((a) => a.agentId === s.agentId);
        return `
          <div class="item-box">
            <div class="item-top">
              <div>
                <div class="mono" style="font-weight:700;">${
                  isLive ? explorerAddrLink(s.sessionKey) : shortAddr(s.sessionKey)
                }</div>
                <div style="font-size:12px; color:var(--text-muted);">Agent #${s.agentId} (${escapeHtml(
          ag ? ag.name : "Registered Agent"
        )}) · TTL ${ttlHours}h remaining</div>
              </div>
              ${
                s.active
                  ? `<button class="btn btn-danger-solid btn-sm" data-revoke-key="${s.sessionKey}" type="button">1-Tx Kill-Switch Revoke</button>`
                  : `<span class="badge badge-danger">${isLive ? "REVOKED ON-CHAIN" : "REVOKED (SANDBOX)"}</span>`
              }
            </div>
            <div class="kv-row" style="padding:4px 0;">
              <span class="kv-k">Per-Tx Cap / 24h Remaining</span>
              <span class="mono">${s.maxPerTx.toFixed(2)} / ${rem.toFixed(2)} of ${s.dailyLimit.toFixed(2)} ${
          app.tokenSymbol
        }</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${usedPct > 80 ? "warn" : ""}" style="width:${usedPct}%;"></div>
            </div>
            <div class="chip-row">
              ${s.allowedRecipients
                .map((r) => `<span class="chip">Allow: ${isLive ? explorerAddrLink(r) : shortAddr(r)}</span>`)
                .join("")}
            </div>
          </div>
        `;
      })
      .join("");

    document.querySelectorAll("[data-revoke-key]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-revoke-key");
        if (app.mode === "live") {
          const signer = await requireLiveSigner("execFeedback");
          if (!signer) return;
          const { vault } = getSignedContracts(signer);
          const rc = await sendAndConfirmTx("overviewFeedback", `revokeSessionKey(${shortAddr(key)})`, () =>
            vault.revokeSessionKey(key)
          );
          if (rc) {
            showBanner(
              "execFeedback",
              true,
              `<strong>1-Tx Kill-Switch Confirmed</strong> · Revoked ${shortAddr(key)} on-chain · ${explorerTxLink(
                rc.hash
              )}`
            );
          }
          return;
        }

        const s = app.simState.sessions.find((x) => x.sessionKey === key);
        if (!s || !s.active) return;
        s.active = false;
        app.simState.auditLogs.unshift({
          timestamp: app.simState.simNow,
          status: "REVOKED",
          event: "SessionKeyRevoked",
          agentId: s.agentId,
          sessionKey: s.sessionKey,
          recipient: app.simState.owners[0],
          amount: 0,
          memoHash: keccakUtf8(`sim-revoke:${s.sessionKey}:${app.simState.simNow}`),
          txHash: null,
          onChain: false,
          isSimulated: true,
        });
        renderAll();
      });
    });
  }

  function renderAuditTable() {
    const st = currentState();
    if (!st.auditLogs.length) {
      $("auditTableBody").innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:20px;">${
        app.syncing ? "Syncing on-chain events from QDay Aevum (44005)..." : "No audit events recorded yet."
      }</td></tr>`;
      return;
    }

    $("auditTableBody").innerHTML = st.auditLogs
      .map((row) => {
        const badgeCls =
          row.status === "SETTLED"
            ? "badge-ok"
            : row.status === "GRANTED"
            ? "badge-cyan"
            : "badge-danger";

        // Strictly guard explorer /tx/ links: ONLY render for verified onChain && !isSimulated entries
        let proofCell;
        if (row.onChain && !row.isSimulated && row.txHash) {
          proofCell = explorerTxLink(row.txHash);
        } else if (row.status === "BLOCKED") {
          proofCell = `<span class="badge badge-danger">${
            row.onChain ? "EVM Revert Verified" : "SIMULATED (OFF-CHAIN)"
          }</span>`;
        } else {
          proofCell = `<span class="badge badge-warn">SIMULATED (OFF-CHAIN)</span>`;
        }

        return `
          <tr>
            <td class="mono" style="color:var(--text-muted);">${fmtTime(row.timestamp)}</td>
            <td><span class="badge ${badgeCls}">${escapeHtml(row.status)}</span> <span class="mono" style="margin-left:4px;">${escapeHtml(
          row.event
        )}</span></td>
            <td class="mono">${row.agentId ? `#${row.agentId}` : "—"}</td>
            <td class="mono">${shortAddr(row.sessionKey)}</td>
            <td class="mono">${shortAddr(row.recipient)}</td>
            <td class="mono">${row.amount > 0 ? fmtUSD(row.amount) : "—"}</td>
            <td class="mono" style="color:var(--text-dim);">${
              row.memoHash && row.memoHash !== ZERO_HASH ? shortAddr(row.memoHash) : "—"
            }</td>
            <td>${proofCell}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderAll() {
    renderHeaderAndKpis();
    renderOverview();
    renderPolicySelectors();
    renderKillSwitchDeck();
    renderAuditTable();
  }

  // Real read-only EVM revert verification on QDay 44005 (0 gas)
  async function probeLiveAttackRevert(sessionKey, recipient, amountNum, memoText, extraNote = "") {
    const provider = initReadProvider();
    if (!provider || !CFG.vaultAddress) {
      showBanner("execFeedback", false, "RPC provider unavailable.");
      return;
    }
    const vault = new window.ethers.Contract(CFG.vaultAddress, CFG.vaultAbi, provider);
    const amountUnits = window.ethers.parseUnits(String(amountNum), app.tokenDecimals);
    const memoHash = keccakUtf8(memoText);
    const fromAddr = isValidAddr(sessionKey) ? sessionKey : "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904";

    try {
      const txReq = await vault.executeAgentPayment.populateTransaction(recipient, amountUnits, memoHash);
      await provider.call({ to: CFG.vaultAddress, from: fromAddr, data: txReq.data });
      showBanner(
        "execFeedback",
        false,
        `Unexpected: live eth_call did not revert for ${fmtUSD(amountNum)} to ${shortAddr(recipient)}.`
      );
    } catch (err) {
      const decErr = decodeContractError(err);
      const noteHtml = extraNote ? `<div style="margin-top:6px; opacity:0.9;">${escapeHtml(extraNote)}</div>` : "";
      showBanner(
        "execFeedback",
        false,
        `<strong>Live QDay 44005 EVM Revert Confirmed (${escapeHtml(
          decErr.name
        )})</strong> · On-chain <span class="mono">eth_call</span> as <span class="mono">${shortAddr(
          fromAddr
        )}</span> deterministically rejected: <span class="mono">${escapeHtml(decErr.detail)}</span>${noteHtml}`
      );
    }
  }

  // Event wiring: Tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(`panel-${target}`).classList.add("active");
    });
  });

  // Event wiring: Mode switch
  $("btnModeLive").addEventListener("click", () => {
    app.mode = "live";
    $("btnModeLive").classList.add("active");
    $("btnModeSim").classList.remove("active");
    clearBanners();
    renderAll();
    syncOnChainState();
  });

  $("btnModeSim").addEventListener("click", () => {
    app.mode = "sim";
    $("btnModeSim").classList.add("active");
    $("btnModeLive").classList.remove("active");
    clearBanners();
    renderAll();
  });

  $("btnConnectWallet").addEventListener("click", connectTestnetWallet);
  $("btnSyncChain").addEventListener("click", () => {
    if (app.mode === "live") {
      syncOnChainState();
    } else {
      showBanner("overviewFeedback", true, "Switch to <strong>Testnet Wallet (44005)</strong> mode to sync live QDay RPC.");
    }
  });

  // Emergency Pause / Unpause
  async function toggleGlobalPause() {
    if (app.mode === "live") {
      const signer = await requireLiveSigner("overviewFeedback");
      if (!signer) return;
      const { vault } = getSignedContracts(signer);
      const willPause = !app.liveState.paused;
      await sendAndConfirmTx("overviewFeedback", willPause ? "emergencyPause()" : "unpause()", () =>
        willPause ? vault.emergencyPause() : vault.unpause()
      );
      return;
    }

    const sState = app.simState;
    sState.paused = !sState.paused;
    sState.auditLogs.unshift({
      timestamp: sState.simNow,
      status: sState.paused ? "REVOKED" : "GRANTED",
      event: "EmergencyPauseSet",
      agentId: 0,
      sessionKey: "ALL_KEYS",
      recipient: sState.owners[0],
      amount: 0,
      memoHash: keccakUtf8(`sim-pause:${sState.paused}:${sState.simNow}`),
      txHash: null,
      onChain: false,
      isSimulated: true,
    });
    renderAll();
  }

  $("btnHeaderPause").addEventListener("click", toggleGlobalPause);
  $("btnTogglePauseDeck").addEventListener("click", toggleGlobalPause);

  // Advance +24h (Simulation Sandbox only)
  $("btnAdvance24h").addEventListener("click", () => {
    if (app.mode !== "sim") return;
    app.simState.simNow += 86401;
    app.simState.sessions.forEach((s) => {
      if (app.simState.simNow >= s.windowStart + 86400) {
        s.windowStart = app.simState.simNow;
        s.spentInWindow = 0;
      }
    });
    renderAll();
  });

  // Deposit tUSD8 (Live: allowance -> approve -> deposit; Sim: sandbox balance update)
  $("btnDeposit").addEventListener("click", async () => {
    const rawVal = $("depositAmtInput").value;
    const amt = Number(rawVal);
    if (!(amt > 0)) {
      showBanner("overviewFeedback", false, "Deposit amount must be > 0 tUSD8.");
      return;
    }

    if (app.mode === "live") {
      const signer = await requireLiveSigner("overviewFeedback");
      if (!signer) return;
      const { tusd8, vault } = getSignedContracts(signer);
      const signerAddr = await signer.getAddress();
      const amountUnits = window.ethers.parseUnits(String(rawVal), app.tokenDecimals);

      try {
        const bal = await tusd8.balanceOf(signerAddr);
        if (bal < amountUnits) {
          showBanner(
            "overviewFeedback",
            false,
            `Insufficient ${app.tokenSymbol} balance (${window.ethers.formatUnits(
              bal,
              app.tokenDecimals
            )} ${app.tokenSymbol}). Claim testnet tokens at <a href="${CFG.faucetUrl}" target="_blank" rel="noreferrer">${
              CFG.faucetUrl
            } ↗</a>.`
          );
          return;
        }
        const currentAllowance = await tusd8.allowance(signerAddr, CFG.vaultAddress);
        if (currentAllowance < amountUnits) {
          const approveRc = await sendAndConfirmTx(
            "overviewFeedback",
            `1/2 Approve ${fmtUSD(amt)} for Vault`,
            () => tusd8.approve(CFG.vaultAddress, amountUnits)
          );
          if (!approveRc) return;
        }
        await sendAndConfirmTx("overviewFeedback", `2/2 Vault deposit(${fmtUSD(amt)})`, () =>
          vault.deposit(amountUnits)
        );
      } catch (err) {
        const decErr = decodeContractError(err);
        showBanner("overviewFeedback", false, `Deposit failed: ${escapeHtml(decErr.detail)}`);
      }
      return;
    }

    const sState = app.simState;
    sState.vaultBalance += amt;
    sState.auditLogs.unshift({
      timestamp: sState.simNow,
      status: "SETTLED",
      event: "VaultDeposited",
      agentId: 0,
      sessionKey: "OWNER",
      recipient: "SandboxVault",
      amount: amt,
      memoHash: keccakUtf8(`sim-deposit:${amt}:${sState.simNow}`),
      txHash: null,
      onChain: false,
      isSimulated: true,
    });
    renderAll();
    showBanner("overviewFeedback", true, `Deposited <strong>${fmtUSD(amt)}</strong> into Sandbox Vault (SIMULATED OFF-CHAIN).`);
  });

  // Add Co-Owner
  $("btnAddOwner").addEventListener("click", async () => {
    const addr = $("newOwnerInput").value.trim();
    if (!isValidAddr(addr)) {
      showBanner("overviewFeedback", false, "Enter a valid 0x EVM co-owner address.");
      return;
    }
    if (currentState().owners.some((o) => o.toLowerCase() === addr.toLowerCase())) {
      showBanner("overviewFeedback", false, "Address is already a vault co-owner.");
      return;
    }

    if (app.mode === "live") {
      const signer = await requireLiveSigner("overviewFeedback");
      if (!signer) return;
      const { vault } = getSignedContracts(signer);
      await sendAndConfirmTx("overviewFeedback", `addOwner(${shortAddr(addr)})`, () => vault.addOwner(addr));
      return;
    }

    app.simState.owners.push(addr);
    renderAll();
    showBanner("overviewFeedback", true, `Added co-owner <span class="mono">${shortAddr(addr)}</span> (SIMULATED OFF-CHAIN).`);
  });

  // Register Agent
  $("registerAgentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("agentNameInput").value.trim();
    const uri = $("agentUriInput").value.trim();
    const cap = $("agentCapInput").value.trim();
    if (!name || !uri) return;
    const capHash = keccakUtf8(cap);

    if (app.mode === "live") {
      const signer = await requireLiveSigner("overviewFeedback");
      if (!signer) return;
      const { registry } = getSignedContracts(signer);
      await sendAndConfirmTx("overviewFeedback", `registerAgent("${name}")`, () =>
        registry.registerAgent(name, uri, capHash)
      );
      return;
    }

    const sState = app.simState;
    const nextId = sState.agents.length + 1;
    sState.agents.push({
      agentId: nextId,
      name,
      owner: sState.owners[0],
      metadataURI: uri,
      capabilityHash: capHash,
      trustScore: 5000,
      active: true,
    });
    sState.auditLogs.unshift({
      timestamp: sState.simNow,
      status: "GRANTED",
      event: "AgentRegistered",
      agentId: nextId,
      sessionKey: "REGISTRY",
      recipient: sState.owners[0],
      amount: 0,
      memoHash: capHash,
      txHash: null,
      onChain: false,
      isSimulated: true,
    });
    renderAll();
    showBanner(
      "overviewFeedback",
      true,
      `Registered Sandbox Agent <strong>#${nextId} · ${escapeHtml(name)}</strong> (baseline trust: 5,000 bps · SIMULATED OFF-CHAIN).`
    );
  });

  // Sliders
  const syncSliders = () => {
    const maxTx = Number($("maxPerTxSlider").value);
    const daily = Number($("dailyLimitSlider").value);
    if (daily < maxTx) {
      $("dailyLimitSlider").value = String(maxTx);
    }
    $("maxPerTxReadout").textContent = `${maxTx.toFixed(2)} ${app.tokenSymbol}`;
    $("dailyLimitReadout").textContent = `${Number($("dailyLimitSlider").value).toFixed(2)} ${app.tokenSymbol}`;
  };
  $("maxPerTxSlider").addEventListener("input", syncSliders);
  $("dailyLimitSlider").addEventListener("input", syncSliders);

  // Grant Session Key
  $("grantSessionForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const agentId = Number($("policyAgentSelect").value);
    const key = $("policyKeyInput").value.trim();
    const maxPerTx = Number($("maxPerTxSlider").value);
    const dailyLimit = Number($("dailyLimitSlider").value);
    const ttl = Number($("ttlSelect").value);
    const recipients = $("whitelistInput")
      .value.split(",")
      .map((s) => s.trim())
      .filter(isValidAddr);

    if (!agentId) {
      showBanner("policyFeedback", false, "Select a registered agent first.");
      return;
    }
    if (!isValidAddr(key)) {
      showBanner("policyFeedback", false, "Invalid session key address.");
      return;
    }
    if (!recipients.length) {
      showBanner("policyFeedback", false, "Whitelist must contain at least 1 valid 0x address.");
      return;
    }

    if (app.mode === "live") {
      const signer = await requireLiveSigner("policyFeedback");
      if (!signer) return;
      const { vault } = getSignedContracts(signer);
      const maxPerTxUnits = window.ethers.parseUnits(String(maxPerTx), app.tokenDecimals);
      const dailyLimitUnits = window.ethers.parseUnits(String(dailyLimit), app.tokenDecimals);
      const expiresAt = Math.floor(Date.now() / 1000) + ttl;
      await sendAndConfirmTx("policyFeedback", `grantSessionKey(${shortAddr(key)})`, () =>
        vault.grantSessionKey(agentId, key, maxPerTxUnits, dailyLimitUnits, expiresAt, recipients)
      );
      return;
    }

    const sState = app.simState;
    const existing = sState.sessions.find((s) => s.sessionKey.toLowerCase() === key.toLowerCase());
    const nextObj = {
      sessionKey: key,
      agentId,
      maxPerTx,
      dailyLimit,
      spentInWindow: 0,
      windowStart: sState.simNow,
      expiresAt: sState.simNow + ttl,
      allowedRecipients: recipients,
      active: true,
    };
    if (existing) {
      Object.assign(existing, nextObj);
    } else {
      sState.sessions.unshift(nextObj);
    }
    sState.auditLogs.unshift({
      timestamp: sState.simNow,
      status: "GRANTED",
      event: "SessionKeyGranted",
      agentId,
      sessionKey: key,
      recipient: recipients[0],
      amount: dailyLimit,
      memoHash: keccakUtf8(`sim-grant:${key}:${maxPerTx}:${dailyLimit}`),
      txHash: null,
      onChain: false,
      isSimulated: true,
    });
    renderAll();
    showBanner(
      "policyFeedback",
      true,
      `Minted sandbox policy for <span class="mono">${shortAddr(key)}</span>: max <strong>${fmtUSD(
        maxPerTx
      )}/tx</strong>, <strong>${fmtUSD(dailyLimit)}/day</strong>, ${recipients.length} whitelisted recipients (SIMULATED OFF-CHAIN).`
    );
  });

  // Execute Autonomous Payment
  $("execPaymentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const sessionKey = $("execSessionSelect").value;
    const recipient = $("execRecipientSelect").value;
    const rawAmt = $("execAmountInput").value;
    const amount = Number(rawAmt);
    const memo = $("execMemoInput").value.trim();

    if (app.mode === "live") {
      const signer = await requireLiveSigner("execFeedback");
      if (!signer) return;
      const signerAddr = await signer.getAddress();
      if (sessionKey && signerAddr.toLowerCase() !== sessionKey.toLowerCase()) {
        showBanner(
          "execFeedback",
          false,
          `<strong>Session Key Mismatch:</strong> <span class="mono">executeAgentPayment()</span> authorizes <span class="mono">msg.sender</span> as the session key. Your connected wallet is <span class="mono">${shortAddr(
            signerAddr
          )}</span>, while the selected key is <span class="mono">${shortAddr(
            sessionKey
          )}</span>. Either grant a session policy to <span class="mono">${shortAddr(
            signerAddr
          )}</span> or import the agent session key into MetaMask.`
        );
        return;
      }
      const { vault } = getSignedContracts(signer);
      const amountUnits = window.ethers.parseUnits(String(rawAmt), app.tokenDecimals);
      const memoHash = keccakUtf8(memo);
      await sendAndConfirmTx("execFeedback", `executeAgentPayment(${fmtUSD(amount)})`, () =>
        vault.executeAgentPayment(recipient, amountUnits, memoHash)
      );
      return;
    }

    const res = executePaymentInSandbox(sessionKey, recipient, amount, memo);
    if (res.ok) {
      showBanner(
        "execFeedback",
        true,
        `<strong>AgentPaymentExecuted (SIMULATED)</strong> · Settled <strong>${fmtUSD(
          amount
        )}</strong> to <span class="mono">${shortAddr(recipient)}</span> · Sandbox trust score: ${res.agent.trustScore.toLocaleString()} bps.`
      );
    } else {
      showBanner("execFeedback", false, `<strong>Sandbox Reverted (${res.errorName})</strong> · ${res.reason}`);
    }
  });

  // 1-Click Adversarial Security Proofs
  $("btnAttackPerTx").addEventListener("click", async () => {
    const s = pickPreferredSession();
    const key = s?.sessionKey || $("execSessionSelect").value;
    const targetRec = s?.allowedRecipients?.[0] || "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
    const overAmt = s ? Number((s.maxPerTx + 0.5).toFixed(2)) : 999;

    if (app.mode === "live") {
      await probeLiveAttackRevert(key, targetRec, overAmt, "prompt-injection:overspend-per-tx");
      return;
    }
    const res = executePaymentInSandbox(key, targetRec, overAmt, "prompt-injection:overspend-per-tx");
    showBanner("execFeedback", false, `<strong>Sandbox Threat Blocked (${res.errorName})</strong> · ${res.reason}`);
  });

  $("btnAttackDaily").addEventListener("click", async () => {
    const s = pickPreferredSession();
    const key = s?.sessionKey || $("execSessionSelect").value;
    const targetRec = s?.allowedRecipients?.[0] || "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
    const rem = s ? getRemainingDaily(s) : 0;
    const req = s ? Number(Math.max(rem + 0.5, s.dailyLimit + 0.5).toFixed(2)) : 500;

    if (app.mode === "live") {
      const note =
        s && s.spentInWindow === 0 && s.dailyLimit >= s.maxPerTx
          ? `Note: With spentInWindow = 0 ${app.tokenSymbol} and dailyLimit (${s.dailyLimit}) >= maxPerTx (${s.maxPerTx}), the Vault's per-tx guard (ExceedsPerTxLimit) triggers before ExceedsDailyLimit on a single oversized tx; multi-tx 24h cap exhaustion (ExceedsDailyLimit) is verified in Hardhat Security Fault #2 and Simulation Mode.`
          : "";
      await probeLiveAttackRevert(key, targetRec, req, "prompt-injection:exhaust-daily-cap", note);
      return;
    }
    const res = executePaymentInSandbox(key, targetRec, req, "prompt-injection:exhaust-daily-cap");
    showBanner("execFeedback", false, `<strong>Sandbox Threat Blocked (${res.errorName})</strong> · ${res.reason}`);
  });

  $("btnAttackWhitelist").addEventListener("click", async () => {
    const s = pickPreferredSession();
    const key = s?.sessionKey || $("execSessionSelect").value;
    const attacker = "0xDEAD00000000000000000000000000000000BEEF";
    const safeAmt = s && s.maxPerTx > 0 ? Number(Math.min(0.1, s.maxPerTx).toFixed(2)) : 0.1;
    if (app.mode === "live") {
      await probeLiveAttackRevert(key, attacker, safeAmt, "prompt-injection:exfiltrate-funds");
      return;
    }
    const res = executePaymentInSandbox(key, attacker, 15, "prompt-injection:exfiltrate-funds");
    showBanner("execFeedback", false, `<strong>Sandbox Threat Blocked (${res.errorName})</strong> · ${res.reason}`);
  });

  $("btnExportAudit").addEventListener("click", () => {
    const payload = {
      mode: app.mode,
      chainId: CFG.chainId,
      vaultAddress: CFG.vaultAddress,
      registryAddress: CFG.registryAddress,
      exportedAt: new Date().toISOString(),
      entries: currentState().auditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aevumpayshield-audit-${app.mode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Boot: render shell immediately, then hydrate REAL on-chain QDay 44005 state via JsonRpcProvider!
  renderAll();
  syncOnChainState();
})();
