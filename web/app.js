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
    registryAddress: null,
    vaultAddress: null,
  };

  const DEFAULT_OWNERS = [
    "0x3F8466026921ea4cB52C4b35b9009a587f588a34",
    "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  ];

  const state = {
    mode: "sim", // "sim" | "live"
    walletAddress: null,
    paused: false,
    simNow: Math.floor(Date.now() / 1000),
    vaultBalance: 5000.0,
    owners: [...DEFAULT_OWNERS],
    agents: [
      {
        agentId: 1,
        name: "AlphaRail Procurement Agent",
        owner: DEFAULT_OWNERS[0],
        metadataURI: "ipfs://bafybeiaevumagent8004spec/agent-1.json",
        capabilityHash: "0x9b82e1a44f3018d0d6b24d2b578cc03a8f19c42e90117c36a4e8f772011a4f12",
        trustScore: 5010,
        active: true,
      },
      {
        agentId: 2,
        name: "QDay Market Data Oracle",
        owner: DEFAULT_OWNERS[1],
        metadataURI: "ipfs://bafybeiaevumagent8004spec/agent-2.json",
        capabilityHash: "0x4c19fa20e77100b82e2a556a41b70882e98cc19112bb29cc330a710a91aa3011",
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
        windowStart: Math.floor(Date.now() / 1000) - 1800,
        expiresAt: Math.floor(Date.now() / 1000) + 7 * 86400,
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
        windowStart: Math.floor(Date.now() / 1000) - 900,
        expiresAt: Math.floor(Date.now() / 1000) + 86400,
        allowedRecipients: ["0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"],
        active: true,
      },
    ],
    auditLogs: [
      {
        timestamp: Math.floor(Date.now() / 1000) - 1400,
        status: "SETTLED",
        event: "AgentPaymentExecuted",
        agentId: 1,
        sessionKey: "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904",
        recipient: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
        amount: 80.0,
        memoHash: "0x6a9d2201c9d03e12f1a818f4048a8914f8a2d21599f18cc8c13b72409f83a110",
        txHash: "0x81f9b2c0d39a4091a5bb3e1a9d001e78c342ab1190f8c102e4410d702a39e104",
      },
      {
        timestamp: Math.floor(Date.now() / 1000) - 920,
        status: "BLOCKED",
        event: "RecipientNotWhitelisted",
        agentId: 1,
        sessionKey: "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904",
        recipient: "0xDEAD00000000000000000000000000000000BEEF",
        amount: 25.0,
        memoHash: "0x11cc8a02e904d215880ab77a14f903c4e0012a988b61e41077ff2290a881e201",
        txHash: null,
      },
      {
        timestamp: Math.floor(Date.now() / 1000) - 410,
        status: "BLOCKED",
        event: "ExceedsPerTxLimit",
        agentId: 1,
        sessionKey: "0xA91e4B0C1732f98A54c03C11f8B32a9088E1C904",
        recipient: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
        amount: 175.0,
        memoHash: "0x993a01f2d8004a119918b7e400a23f9910e58a41b7c0098871234490aa7c1122",
        txHash: null,
      },
      {
        timestamp: Math.floor(Date.now() / 1000) - 180,
        status: "GRANTED",
        event: "SessionKeyGranted",
        agentId: 2,
        sessionKey: "0xC44B918eD39f01a8B2196A02e7C5A817E0921F71",
        recipient: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
        amount: 0,
        memoHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
        txHash: "0x42c90018a77b39f1e882a0d3c74a1180e1920aa884b1001c78f21d0889aa3410",
      },
    ],
  };

  // Helpers
  const $ = (id) => document.getElementById(id);
  const shortAddr = (a) => (a && a.length > 12 ? `${a.slice(0, 6)}...${a.slice(-4)}` : a || "—");
  const fmtUSD = (n) => `${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} tUSD8`;
  const fmtTime = (ts) => new Date(ts * 1000).toISOString().replace("T", " ").slice(0, 19);

  function pseudoHash(seedStr) {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < seedStr.length; i++) {
      const c = seedStr.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    }
    const part = (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).repeat(4);
    return "0x" + part.slice(0, 64);
  }

  function showBanner(elId, ok, html) {
    const el = $(elId);
    if (!el) return;
    el.className = `feedback-banner show ${ok ? "ok" : "err"}`;
    el.innerHTML = html;
  }

  function isValidAddr(addr) {
    return /^0x[a-fA-F0-9]{40}$/.test((addr || "").trim());
  }

  function getRemainingDaily(session) {
    if (!session.active || state.simNow > session.expiresAt) return 0;
    if (state.simNow >= session.windowStart + 86400) return session.dailyLimit;
    return Math.max(0, session.dailyLimit - session.spentInWindow);
  }

  // Core Guarded Execution Engine (mirrors AevumPayShieldVault.sol invariants 1:1)
  function executePaymentInEngine(sessionKey, recipient, amount, memoText) {
    const policy = state.sessions.find((s) => s.sessionKey.toLowerCase() === sessionKey.toLowerCase());
    const memoHash = pseudoHash(`memo:${memoText}:${state.simNow}`);
    const agent = policy ? state.agents.find((a) => a.agentId === policy.agentId) : null;

    const recordBlocked = (errorName, reason) => {
      state.auditLogs.unshift({
        timestamp: state.simNow,
        status: "BLOCKED",
        event: errorName,
        agentId: policy ? policy.agentId : 0,
        sessionKey,
        recipient,
        amount,
        memoHash,
        txHash: null,
      });
      renderAll();
      return { ok: false, errorName, reason };
    };

    if (state.paused) return recordBlocked("VaultPaused", "Vault emergency pause is active.");
    if (!policy) return recordBlocked("InvalidSessionKey", "Session key has no policy registered.");
    if (!policy.active) return recordBlocked("SessionRevoked", "Session key was revoked via 1-tx Kill-Switch.");
    if (state.simNow > policy.expiresAt) return recordBlocked("SessionExpired", "Session TTL has expired.");
    if (!agent || !agent.active) return recordBlocked("AgentNotActive", "ERC-8004 agent identity is deactivated.");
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

    if (state.simNow >= policy.windowStart + 86400) {
      policy.windowStart = state.simNow;
      policy.spentInWindow = 0;
    }

    const remaining = policy.dailyLimit - policy.spentInWindow;
    if (amount > remaining) {
      return recordBlocked(
        "ExceedsDailyLimit",
        `Requested ${fmtUSD(amount)} exceeds remaining 24h allowance of ${fmtUSD(remaining)}.`
      );
    }
    if (state.vaultBalance < amount) {
      return recordBlocked("InsufficientVaultBalance", "Vault tUSD8 treasury balance insufficient.");
    }

    // CEI Settlement
    policy.spentInWindow += amount;
    state.vaultBalance -= amount;
    agent.trustScore = Math.min(10000, agent.trustScore + 10);
    const txHash = pseudoHash(`tx:${sessionKey}:${recipient}:${amount}:${state.simNow}`);

    state.auditLogs.unshift({
      timestamp: state.simNow,
      status: "SETTLED",
      event: "AgentPaymentExecuted",
      agentId: agent.agentId,
      sessionKey,
      recipient,
      amount,
      memoHash,
      txHash,
    });

    renderAll();
    return { ok: true, txHash, memoHash, agent };
  }

  // Rendering
  function renderHeaderAndKpis() {
    const primarySession = state.sessions[0];
    const remaining = primarySession ? getRemainingDaily(primarySession) : 0;
    const settledCount = state.auditLogs.filter((l) => l.status === "SETTLED").length;
    const blockedCount = state.auditLogs.filter((l) => l.status === "BLOCKED").length;
    const activeAgents = state.agents.filter((a) => a.active).length;
    const topAgent = state.agents[0];

    $("kpiVaultBal").textContent = fmtUSD(state.vaultBalance);
    $("kpiAgentsCount").textContent = `${activeAgents} / ${state.agents.length} Active`;
    $("kpiTrustBadge").textContent = `${(topAgent?.trustScore ?? 5000).toLocaleString()} bps Trust`;

    if (primarySession) {
      $("kpiDailyRemaining").textContent = `${remaining.toFixed(2)} / ${primarySession.dailyLimit.toFixed(2)} tUSD8`;
      $("kpiSessionSub").textContent = `Rolling 24h cap · Max ${primarySession.maxPerTx.toFixed(2)} tUSD8/tx`;
      const stEl = $("kpiSessionStatus");
      if (state.paused) {
        stEl.className = "badge badge-danger";
        stEl.textContent = "Vault Paused";
      } else if (!primarySession.active) {
        stEl.className = "badge badge-danger";
        stEl.textContent = "Key Revoked";
      } else {
        stEl.className = "badge badge-ok";
        stEl.textContent = "Active Key";
      }
    }

    $("kpiReceiptsCount").textContent = `${settledCount} Settled · ${blockedCount} Blocked`;
    $("tabBadgeAgents").textContent = String(state.agents.length);
    $("tabBadgeKeys").textContent = String(state.sessions.filter((s) => s.active).length);
    $("tabBadgeAudit").textContent = String(state.auditLogs.length);

    $("pauseBadge").style.display = state.paused ? "inline-flex" : "none";
    $("btnHeaderPause").textContent = state.paused ? "Unpause Vault" : "Emergency Pause";
    $("btnTogglePauseDeck").textContent = state.paused
      ? "Lift Global Emergency Pause"
      : "Trigger Global Emergency Pause";

    $("vaultAddrLabel").textContent = CFG.vaultAddress
      ? shortAddr(CFG.vaultAddress)
      : "SimVault (0xAe74...91B2)";
    $("registryAddrLabel").textContent = CFG.registryAddress
      ? shortAddr(CFG.registryAddress)
      : "SimERC8004 (0x8004...C410)";
  }

  function renderOverview() {
    $("ownerCountLabel").textContent = String(state.owners.length);
    $("ownersList").innerHTML = state.owners
      .map((o, i) => `<span class="chip">Owner #${i + 1}: ${shortAddr(o)}</span>`)
      .join("");

    $("agentsList").innerHTML = state.agents
      .map((a) => {
        const trustPct = Math.round((a.trustScore / 10000) * 100);
        return `
          <div class="item-box">
            <div class="item-top">
              <div>
                <strong>#${a.agentId} · ${a.name}</strong>
                <div class="mono" style="font-size:11.5px; color:var(--text-muted);">Owner: ${shortAddr(a.owner)} · ${a.metadataURI}</div>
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
              <span class="kv-k">ERC-8004 Trust Score</span>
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
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-toggle-agent"));
        const ag = state.agents.find((x) => x.agentId === id);
        if (!ag) return;
        ag.active = !ag.active;
        state.auditLogs.unshift({
          timestamp: state.simNow,
          status: ag.active ? "GRANTED" : "REVOKED",
          event: "AgentStatusChanged",
          agentId: ag.agentId,
          sessionKey: "—",
          recipient: ag.owner,
          amount: 0,
          memoHash: ag.capabilityHash,
          txHash: pseudoHash(`agent-status:${ag.agentId}:${ag.active}:${state.simNow}`),
        });
        renderAll();
      });
    });
  }

  function renderPolicySelectors() {
    $("policyAgentSelect").innerHTML = state.agents
      .map((a) => `<option value="${a.agentId}">Agent #${a.agentId} — ${a.name} (${a.active ? "Active" : "Paused"})</option>`)
      .join("");

    $("execSessionSelect").innerHTML = state.sessions
      .map((s) => {
        const rem = getRemainingDaily(s);
        const tag = !s.active ? "REVOKED" : `${rem.toFixed(0)} tUSD8 left`;
        return `<option value="${s.sessionKey}">${shortAddr(s.sessionKey)} · Agent #${s.agentId} (${tag})</option>`;
      })
      .join("");
  }

  function renderKillSwitchDeck() {
    $("sessionKeysDeck").innerHTML = state.sessions
      .map((s) => {
        const rem = getRemainingDaily(s);
        const usedPct = s.dailyLimit > 0 ? Math.min(100, Math.round(((s.dailyLimit - rem) / s.dailyLimit) * 100)) : 100;
        const ttlHours = Math.max(0, Math.round((s.expiresAt - state.simNow) / 3600));
        const ag = state.agents.find((a) => a.agentId === s.agentId);
        return `
          <div class="item-box">
            <div class="item-top">
              <div>
                <div class="mono" style="font-weight:700;">${shortAddr(s.sessionKey)}</div>
                <div style="font-size:12px; color:var(--text-muted);">Agent #${s.agentId} (${ag ? ag.name : "Unknown"}) · TTL ${ttlHours}h remaining</div>
              </div>
              ${
                s.active
                  ? `<button class="btn btn-danger-solid btn-sm" data-revoke-key="${s.sessionKey}" type="button">1-Tx Kill-Switch Revoke</button>`
                  : `<span class="badge badge-danger">REVOKED ON-CHAIN</span>`
              }
            </div>
            <div class="kv-row" style="padding:4px 0;">
              <span class="kv-k">Per-Tx Cap / 24h Remaining</span>
              <span class="mono">${s.maxPerTx.toFixed(2)} / ${rem.toFixed(2)} of ${s.dailyLimit.toFixed(2)} tUSD8</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${usedPct > 80 ? "warn" : ""}" style="width:${usedPct}%;"></div>
            </div>
            <div class="chip-row">
              ${s.allowedRecipients.map((r) => `<span class="chip">Allow: ${shortAddr(r)}</span>`).join("")}
            </div>
          </div>
        `;
      })
      .join("");

    document.querySelectorAll("[data-revoke-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-revoke-key");
        const s = state.sessions.find((x) => x.sessionKey === key);
        if (!s || !s.active) return;
        s.active = false;
        state.auditLogs.unshift({
          timestamp: state.simNow,
          status: "REVOKED",
          event: "SessionKeyRevoked",
          agentId: s.agentId,
          sessionKey: s.sessionKey,
          recipient: state.owners[0],
          amount: 0,
          memoHash: pseudoHash(`revoke:${s.sessionKey}:${state.simNow}`),
          txHash: pseudoHash(`revoke-tx:${s.sessionKey}:${state.simNow}`),
        });
        renderAll();
      });
    });
  }

  function renderAuditTable() {
    $("auditTableBody").innerHTML = state.auditLogs
      .map((row) => {
        const badgeCls =
          row.status === "SETTLED"
            ? "badge-ok"
            : row.status === "GRANTED"
            ? "badge-cyan"
            : "badge-danger";
        const proofCell = row.txHash
          ? `<a class="mono" href="${CFG.explorerUrl}/tx/${row.txHash}" target="_blank" rel="noreferrer">${shortAddr(row.txHash)} ↗</a>`
          : `<span class="badge badge-danger">Reverted Safely</span>`;
        return `
          <tr>
            <td class="mono" style="color:var(--text-muted);">${fmtTime(row.timestamp)}</td>
            <td><span class="badge ${badgeCls}">${row.status}</span> <span class="mono" style="margin-left:4px;">${row.event}</span></td>
            <td class="mono">#${row.agentId}</td>
            <td class="mono">${shortAddr(row.sessionKey)}</td>
            <td class="mono">${shortAddr(row.recipient)}</td>
            <td class="mono">${row.amount > 0 ? fmtUSD(row.amount) : "—"}</td>
            <td class="mono" style="color:var(--text-dim);">${shortAddr(row.memoHash)}</td>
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

  // Wallet connection (QDay Aevum 44005)
  async function connectTestnetWallet() {
    if (!window.ethereum) {
      showBanner(
        "overviewFeedback",
        false,
        `No EIP-1193 wallet (MetaMask) detected in browser. Use <strong>Live Simulation Mode</strong> to test every flow with zero setup, or install MetaMask.`
      );
      return;
    }
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      state.walletAddress = accounts[0];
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
        }
      }
      const pill = $("modeStatusPill");
      pill.className = "pill pill-live";
      pill.innerHTML = `<span class="dot"></span>QDAY 44005 · ${shortAddr(state.walletAddress)}`;
    } catch (err) {
      showBanner("overviewFeedback", false, `Wallet connection cancelled: ${err.message || err}`);
    }
  }

  // Event wiring
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(`panel-${target}`).classList.add("active");
    });
  });

  $("btnModeSim").addEventListener("click", () => {
    state.mode = "sim";
    $("btnModeSim").classList.add("active");
    $("btnModeLive").classList.remove("active");
    $("btnConnectWallet").style.display = "none";
    const pill = $("modeStatusPill");
    pill.className = "pill pill-sim";
    pill.innerHTML = `<span class="dot"></span>SIMULATION MODE · READY`;
  });

  $("btnModeLive").addEventListener("click", () => {
    state.mode = "live";
    $("btnModeLive").classList.add("active");
    $("btnModeSim").classList.remove("active");
    $("btnConnectWallet").style.display = "inline-flex";
    const pill = $("modeStatusPill");
    pill.className = "pill pill-live";
    pill.innerHTML = state.walletAddress
      ? `<span class="dot"></span>QDAY 44005 · ${shortAddr(state.walletAddress)}`
      : `<span class="dot"></span>TESTNET 44005 · CONNECT WALLET`;
  });

  $("btnConnectWallet").addEventListener("click", connectTestnetWallet);

  function toggleGlobalPause() {
    state.paused = !state.paused;
    state.auditLogs.unshift({
      timestamp: state.simNow,
      status: state.paused ? "REVOKED" : "GRANTED",
      event: "EmergencyPauseSet",
      agentId: 0,
      sessionKey: "ALL_KEYS",
      recipient: state.owners[0],
      amount: 0,
      memoHash: pseudoHash(`pause:${state.paused}:${state.simNow}`),
      txHash: pseudoHash(`pause-tx:${state.paused}:${state.simNow}`),
    });
    renderAll();
  }

  $("btnHeaderPause").addEventListener("click", toggleGlobalPause);
  $("btnTogglePauseDeck").addEventListener("click", toggleGlobalPause);

  $("btnAdvance24h").addEventListener("click", () => {
    state.simNow += 86401;
    state.sessions.forEach((s) => {
      if (state.simNow >= s.windowStart + 86400) {
        s.windowStart = state.simNow;
        s.spentInWindow = 0;
      }
    });
    renderAll();
  });

  $("btnDeposit").addEventListener("click", () => {
    const amt = Number($("depositAmtInput").value);
    if (!(amt > 0)) {
      showBanner("overviewFeedback", false, "Deposit amount must be > 0 tUSD8.");
      return;
    }
    state.vaultBalance += amt;
    state.auditLogs.unshift({
      timestamp: state.simNow,
      status: "SETTLED",
      event: "VaultDeposited",
      agentId: 0,
      sessionKey: "OWNER",
      recipient: "VaultTreasury",
      amount: amt,
      memoHash: pseudoHash(`deposit:${amt}:${state.simNow}`),
      txHash: pseudoHash(`deposit-tx:${amt}:${state.simNow}`),
    });
    renderAll();
    showBanner("overviewFeedback", true, `Deposited <strong>${fmtUSD(amt)}</strong> into Multi-Owner Vault.`);
  });

  $("btnAddOwner").addEventListener("click", () => {
    const addr = $("newOwnerInput").value.trim();
    if (!isValidAddr(addr)) {
      showBanner("overviewFeedback", false, "Enter a valid 0x EVM co-owner address.");
      return;
    }
    if (state.owners.some((o) => o.toLowerCase() === addr.toLowerCase())) {
      showBanner("overviewFeedback", false, "Address is already a vault co-owner.");
      return;
    }
    state.owners.push(addr);
    renderAll();
    showBanner("overviewFeedback", true, `Added co-owner <span class="mono">${shortAddr(addr)}</span>.`);
  });

  $("registerAgentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("agentNameInput").value.trim();
    const uri = $("agentUriInput").value.trim();
    const cap = $("agentCapInput").value.trim();
    if (!name || !uri) return;
    const nextId = state.agents.length + 1;
    state.agents.push({
      agentId: nextId,
      name,
      owner: state.walletAddress || state.owners[0],
      metadataURI: uri,
      capabilityHash: pseudoHash(cap),
      trustScore: 5000,
      active: true,
    });
    state.auditLogs.unshift({
      timestamp: state.simNow,
      status: "GRANTED",
      event: "AgentRegistered",
      agentId: nextId,
      sessionKey: "ERC-8004",
      recipient: state.owners[0],
      amount: 0,
      memoHash: pseudoHash(cap),
      txHash: pseudoHash(`reg:${nextId}:${state.simNow}`),
    });
    renderAll();
    showBanner("overviewFeedback", true, `Registered ERC-8004 Agent <strong>#${nextId} · ${name}</strong> (baseline trust: 5,000 bps).`);
  });

  // Sliders
  const syncSliders = () => {
    const maxTx = Number($("maxPerTxSlider").value);
    const daily = Number($("dailyLimitSlider").value);
    if (daily < maxTx) {
      $("dailyLimitSlider").value = String(maxTx);
    }
    $("maxPerTxReadout").textContent = `${maxTx.toFixed(2)} tUSD8`;
    $("dailyLimitReadout").textContent = `${Number($("dailyLimitSlider").value).toFixed(2)} tUSD8`;
  };
  $("maxPerTxSlider").addEventListener("input", syncSliders);
  $("dailyLimitSlider").addEventListener("input", syncSliders);

  $("grantSessionForm").addEventListener("submit", (e) => {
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

    if (!isValidAddr(key)) {
      showBanner("policyFeedback", false, "Invalid session key address.");
      return;
    }
    if (recipients.length === 0) {
      showBanner("policyFeedback", false, "Whitelist must contain at least 1 valid 0x address.");
      return;
    }

    const existing = state.sessions.find((s) => s.sessionKey.toLowerCase() === key.toLowerCase());
    const nextObj = {
      sessionKey: key,
      agentId,
      maxPerTx,
      dailyLimit,
      spentInWindow: 0,
      windowStart: state.simNow,
      expiresAt: state.simNow + ttl,
      allowedRecipients: recipients,
      active: true,
    };
    if (existing) {
      Object.assign(existing, nextObj);
    } else {
      state.sessions.unshift(nextObj);
    }

    state.auditLogs.unshift({
      timestamp: state.simNow,
      status: "GRANTED",
      event: "SessionKeyGranted",
      agentId,
      sessionKey: key,
      recipient: recipients[0],
      amount: 0,
      memoHash: pseudoHash(`grant:${key}:${maxPerTx}:${dailyLimit}`),
      txHash: pseudoHash(`grant-tx:${key}:${state.simNow}`),
    });
    renderAll();
    showBanner(
      "policyFeedback",
      true,
      `Minted scoped policy for <span class="mono">${shortAddr(key)}</span>: max <strong>${fmtUSD(maxPerTx)}/tx</strong>, <strong>${fmtUSD(dailyLimit)}/day</strong>, ${recipients.length} whitelisted recipients.`
    );
  });

  $("execPaymentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const sessionKey = $("execSessionSelect").value;
    const recipient = $("execRecipientSelect").value;
    const amount = Number($("execAmountInput").value);
    const memo = $("execMemoInput").value.trim();
    const res = executePaymentInEngine(sessionKey, recipient, amount, memo);
    if (res.ok) {
      showBanner(
        "execFeedback",
        true,
        `<strong>AgentPaymentExecuted</strong> · Settled <strong>${fmtUSD(amount)}</strong> to <span class="mono">${shortAddr(recipient)}</span> · Trust score boosted to ${res.agent.trustScore.toLocaleString()} bps.`
      );
    } else {
      showBanner("execFeedback", false, `<strong>Reverted (${res.errorName})</strong> · ${res.reason}`);
    }
  });

  // 1-Click Threat Simulations
  $("btnAttackPerTx").addEventListener("click", () => {
    const key = $("execSessionSelect").value;
    const res = executePaymentInEngine(
      key,
      "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
      999,
      "prompt-injection:overspend-per-tx"
    );
    showBanner("execFeedback", false, `<strong>Threat Blocked (${res.errorName})</strong> · ${res.reason}`);
  });

  $("btnAttackDaily").addEventListener("click", () => {
    const key = $("execSessionSelect").value;
    const s = state.sessions.find((x) => x.sessionKey === key) || state.sessions[0];
    const overDaily = Math.min(s.maxPerTx, getRemainingDaily(s) + 15);
    const req = overDaily > getRemainingDaily(s) ? overDaily : s.dailyLimit + 10;
    const res = executePaymentInEngine(
      key,
      s.allowedRecipients[0],
      req,
      "prompt-injection:exhaust-daily-cap"
    );
    showBanner("execFeedback", false, `<strong>Threat Blocked (${res.errorName})</strong> · ${res.reason}`);
  });

  $("btnAttackWhitelist").addEventListener("click", () => {
    const key = $("execSessionSelect").value;
    const res = executePaymentInEngine(
      key,
      "0xDEAD00000000000000000000000000000000BEEF",
      15,
      "prompt-injection:exfiltrate-funds"
    );
    showBanner("execFeedback", false, `<strong>Threat Blocked (${res.errorName})</strong> · ${res.reason}`);
  });

  $("btnExportAudit").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state.auditLogs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aevumpayshield-audit-trail.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  renderAll();
})();
