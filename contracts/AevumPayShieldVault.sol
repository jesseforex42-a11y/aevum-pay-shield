// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Minimal {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

interface IAgentIdentityRegistry {
    function isAgentActive(uint256 agentId) external view returns (bool);
    function recordTrustSignal(uint256 agentId, int16 delta, bytes32 evidenceHash) external;
}

/// @title AevumPayShieldVault
/// @author AlphaRail Studio (@jesseforex42-a11y)
/// @notice Multi-owner ERC-20 (tUSD8) treasury vault enforcing least-privilege scoped session keys
///         for ERC-8004 autonomous AI agents: per-tx cap, rolling 24h cap, TTL expiry, recipient
///         whitelist, 1-tx instant kill-switch revocation, reentrancy guard, and immutable audit receipts.
contract AevumPayShieldVault {
    struct SessionPolicy {
        uint256 agentId;
        uint256 maxPerTx;
        uint256 dailyLimit;
        uint256 spentInWindow;
        uint64 windowStart;
        uint64 expiresAt;
        uint64 epoch;
        bool active;
    }

    address public immutable token;
    IAgentIdentityRegistry public immutable registry;

    bool public paused;
    uint256 public ownerCount;
    uint256 public totalPaymentsExecuted;
    uint256 public totalVolumeTransferred;

    uint256 private _reentrancyStatus = 1;

    address[] private _ownerList;
    mapping(address => bool) public isOwner;

    address[] private _sessionKeyList;
    mapping(address => bool) private _knownSessionKey;
    mapping(address => SessionPolicy) private _policies;
    mapping(address => mapping(uint64 => mapping(address => bool))) private _recipientAllowed;
    mapping(address => mapping(uint64 => address[])) private _policyRecipients;

    error NotOwner(address caller);
    error VaultPaused();
    error ZeroAddress();
    error ZeroAmount();
    error InvalidPolicy(string reason);
    error AlreadyOwner(address account);
    error CannotRemoveLastOwner();
    error InvalidSessionKey(address sessionKey);
    error SessionRevoked(address sessionKey);
    error SessionExpired(address sessionKey, uint64 expiresAt, uint256 currentTime);
    error AgentNotActive(uint256 agentId);
    error RecipientNotWhitelisted(address sessionKey, address recipient);
    error ExceedsPerTxLimit(uint256 amount, uint256 maxPerTx);
    error ExceedsDailyLimit(uint256 requested, uint256 remainingDaily);
    error InsufficientVaultBalance(uint256 requested, uint256 available);
    error SafeTransferFailed(address tokenAddress);
    error ReentrancyDetected();

    event OwnerAdded(address indexed newOwner, address indexed addedBy);
    event OwnerRemoved(address indexed removedOwner, address indexed removedBy);
    event VaultDeposited(address indexed depositor, uint256 amount);
    event VaultWithdrawn(address indexed to, uint256 amount, address indexed authorizedBy);
    event EmergencyPauseSet(bool paused, address indexed triggeredBy);

    event SessionKeyGranted(
        uint256 indexed agentId,
        address indexed sessionKey,
        uint256 maxPerTx,
        uint256 dailyLimit,
        uint64 expiresAt,
        address[] allowedRecipients,
        address indexed grantedBy
    );
    event SessionKeyRevoked(
        uint256 indexed agentId,
        address indexed sessionKey,
        address indexed revokedBy,
        uint256 timestamp
    );
    event RecipientWhitelistUpdated(
        address indexed sessionKey,
        address indexed recipient,
        bool allowed
    );
    event AgentPaymentExecuted(
        uint256 indexed agentId,
        address indexed sessionKey,
        address indexed recipient,
        uint256 amount,
        bytes32 memoHash,
        uint256 timestamp
    );

    modifier onlyOwner() {
        if (!isOwner[msg.sender]) revert NotOwner(msg.sender);
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert VaultPaused();
        _;
    }

    modifier nonReentrant() {
        if (_reentrancyStatus != 1) revert ReentrancyDetected();
        _reentrancyStatus = 2;
        _;
        _reentrancyStatus = 1;
    }

    constructor(
        address _token,
        address _registry,
        address[] memory _initialOwners
    ) {
        if (_token == address(0) || _registry == address(0)) revert ZeroAddress();
        if (_initialOwners.length == 0) revert InvalidPolicy("No initial owners");

        token = _token;
        registry = IAgentIdentityRegistry(_registry);

        for (uint256 i = 0; i < _initialOwners.length; i++) {
            address ownerAddr = _initialOwners[i];
            if (ownerAddr == address(0)) revert ZeroAddress();
            if (!isOwner[ownerAddr]) {
                isOwner[ownerAddr] = true;
                _ownerList.push(ownerAddr);
                ownerCount += 1;
                emit OwnerAdded(ownerAddr, msg.sender);
            }
        }
    }

    /// @notice Add a co-owner to this treasury vault.
    function addOwner(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        if (isOwner[newOwner]) revert AlreadyOwner(newOwner);

        isOwner[newOwner] = true;
        _ownerList.push(newOwner);
        ownerCount += 1;
        emit OwnerAdded(newOwner, msg.sender);
    }

    /// @notice Remove an existing owner (cannot remove the last remaining owner).
    function removeOwner(address ownerToRemove) external onlyOwner {
        if (!isOwner[ownerToRemove]) revert NotOwner(ownerToRemove);
        if (ownerCount <= 1) revert CannotRemoveLastOwner();

        isOwner[ownerToRemove] = false;
        ownerCount -= 1;
        emit OwnerRemoved(ownerToRemove, msg.sender);
    }

    /// @notice Deposit tUSD8 into the vault treasury (caller must approve vault first).
    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _safeTransferFrom(token, msg.sender, address(this), amount);
        emit VaultDeposited(msg.sender, amount);
    }

    /// @notice Owner withdrawal from vault treasury.
    function withdraw(address to, uint256 amount) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        uint256 available = IERC20Minimal(token).balanceOf(address(this));
        if (available < amount) revert InsufficientVaultBalance(amount, available);

        _safeTransfer(token, to, amount);
        emit VaultWithdrawn(to, amount, msg.sender);
    }

    /// @notice Grant or rotate a least-privilege scoped session key for an active ERC-8004 agent.
    function grantSessionKey(
        uint256 agentId,
        address sessionKey,
        uint256 maxPerTx,
        uint256 dailyLimit,
        uint64 expiresAt,
        address[] calldata allowedRecipients
    ) external onlyOwner whenNotPaused {
        if (sessionKey == address(0)) revert ZeroAddress();
        if (isOwner[sessionKey]) revert InvalidPolicy("Owner cannot be session key");
        if (!registry.isAgentActive(agentId)) revert AgentNotActive(agentId);
        if (maxPerTx == 0 || dailyLimit == 0) revert InvalidPolicy("Zero spend cap");
        if (maxPerTx > dailyLimit) revert InvalidPolicy("maxPerTx exceeds dailyLimit");
        if (expiresAt <= block.timestamp) revert InvalidPolicy("Expiry must be in future");
        if (allowedRecipients.length == 0) revert InvalidPolicy("Empty recipient whitelist");

        SessionPolicy storage existing = _policies[sessionKey];
        uint64 nextEpoch = existing.epoch + 1;

        _policies[sessionKey] = SessionPolicy({
            agentId: agentId,
            maxPerTx: maxPerTx,
            dailyLimit: dailyLimit,
            spentInWindow: 0,
            windowStart: uint64(block.timestamp),
            expiresAt: expiresAt,
            epoch: nextEpoch,
            active: true
        });

        if (!_knownSessionKey[sessionKey]) {
            _knownSessionKey[sessionKey] = true;
            _sessionKeyList.push(sessionKey);
        }

        for (uint256 i = 0; i < allowedRecipients.length; i++) {
            address r = allowedRecipients[i];
            if (r == address(0)) revert ZeroAddress();
            if (!_recipientAllowed[sessionKey][nextEpoch][r]) {
                _recipientAllowed[sessionKey][nextEpoch][r] = true;
                _policyRecipients[sessionKey][nextEpoch].push(r);
            }
        }

        emit SessionKeyGranted(
            agentId,
            sessionKey,
            maxPerTx,
            dailyLimit,
            expiresAt,
            allowedRecipients,
            msg.sender
        );
    }

    /// @notice Update recipient whitelist for an active session key.
    function setRecipientAllowed(
        address sessionKey,
        address recipient,
        bool allowed
    ) external onlyOwner {
        if (recipient == address(0)) revert ZeroAddress();
        SessionPolicy storage policy = _policies[sessionKey];
        if (policy.epoch == 0) revert InvalidSessionKey(sessionKey);

        uint64 epoch = policy.epoch;
        bool currentlyAllowed = _recipientAllowed[sessionKey][epoch][recipient];
        if (allowed && !currentlyAllowed) {
            _policyRecipients[sessionKey][epoch].push(recipient);
        }
        _recipientAllowed[sessionKey][epoch][recipient] = allowed;

        emit RecipientWhitelistUpdated(sessionKey, recipient, allowed);
    }

    /// @notice 1-tx instant Kill-Switch revocation of a compromised or runaway agent session key.
    function revokeSessionKey(address sessionKey) external onlyOwner {
        SessionPolicy storage policy = _policies[sessionKey];
        if (policy.epoch == 0) revert InvalidSessionKey(sessionKey);

        policy.active = false;
        emit SessionKeyRevoked(policy.agentId, sessionKey, msg.sender, block.timestamp);
    }

    /// @notice Global 1-tx emergency circuit breaker halting all agent payments.
    function emergencyPause() external onlyOwner {
        paused = true;
        emit EmergencyPauseSet(true, msg.sender);
    }

    /// @notice Lift the emergency pause.
    function unpause() external onlyOwner {
        paused = false;
        emit EmergencyPauseSet(false, msg.sender);
    }

    /// @notice Execute an autonomous tUSD8 payment from a scoped session key (msg.sender).
    function executeAgentPayment(
        address recipient,
        uint256 amount,
        bytes32 memoHash
    ) external nonReentrant whenNotPaused returns (bytes32 receiptId) {
        SessionPolicy storage policy = _policies[msg.sender];
        if (policy.epoch == 0) revert InvalidSessionKey(msg.sender);
        if (!policy.active) revert SessionRevoked(msg.sender);
        if (block.timestamp > policy.expiresAt) {
            revert SessionExpired(msg.sender, policy.expiresAt, block.timestamp);
        }
        if (!registry.isAgentActive(policy.agentId)) {
            revert AgentNotActive(policy.agentId);
        }
        if (recipient == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (!_recipientAllowed[msg.sender][policy.epoch][recipient]) {
            revert RecipientNotWhitelisted(msg.sender, recipient);
        }
        if (amount > policy.maxPerTx) {
            revert ExceedsPerTxLimit(amount, policy.maxPerTx);
        }

        // Rolling 24-hour window reset
        if (block.timestamp >= uint256(policy.windowStart) + 1 days) {
            policy.windowStart = uint64(block.timestamp);
            policy.spentInWindow = 0;
        }

        uint256 remainingDaily = policy.dailyLimit - policy.spentInWindow;
        if (amount > remainingDaily) {
            revert ExceedsDailyLimit(amount, remainingDaily);
        }

        uint256 available = IERC20Minimal(token).balanceOf(address(this));
        if (available < amount) {
            revert InsufficientVaultBalance(amount, available);
        }

        // Effects before interactions (CEI)
        policy.spentInWindow += amount;
        totalPaymentsExecuted += 1;
        totalVolumeTransferred += amount;

        receiptId = keccak256(
            abi.encodePacked(
                policy.agentId,
                msg.sender,
                recipient,
                amount,
                memoHash,
                block.timestamp,
                totalPaymentsExecuted
            )
        );

        _safeTransfer(token, recipient, amount);

        // Best-effort trust signal feedback to ERC-8004 registry (never blocks settlement)
        try registry.recordTrustSignal(policy.agentId, 10, receiptId) {} catch {}

        emit AgentPaymentExecuted(
            policy.agentId,
            msg.sender,
            recipient,
            amount,
            memoHash,
            block.timestamp
        );
    }

    function getSessionPolicy(
        address sessionKey
    ) external view returns (SessionPolicy memory) {
        return _policies[sessionKey];
    }

    function isRecipientWhitelisted(
        address sessionKey,
        address recipient
    ) external view returns (bool) {
        uint64 epoch = _policies[sessionKey].epoch;
        if (epoch == 0) return false;
        return _recipientAllowed[sessionKey][epoch][recipient];
    }

    function getAllowedRecipients(
        address sessionKey
    ) external view returns (address[] memory) {
        uint64 epoch = _policies[sessionKey].epoch;
        return _policyRecipients[sessionKey][epoch];
    }

    function getRemainingDailyAllowance(
        address sessionKey
    ) external view returns (uint256) {
        SessionPolicy storage policy = _policies[sessionKey];
        if (!policy.active || block.timestamp > policy.expiresAt) return 0;
        if (block.timestamp >= uint256(policy.windowStart) + 1 days) {
            return policy.dailyLimit;
        }
        return policy.dailyLimit - policy.spentInWindow;
    }

    function vaultBalance() external view returns (uint256) {
        return IERC20Minimal(token).balanceOf(address(this));
    }

    function getOwners() external view returns (address[] memory) {
        return _ownerList;
    }

    function getSessionKeys() external view returns (address[] memory) {
        return _sessionKeyList;
    }

    function _safeTransfer(address tokenAddr, address to, uint256 value) private {
        (bool success, bytes memory data) = tokenAddr.call(
            abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, value)
        );
        if (!success || (data.length != 0 && !abi.decode(data, (bool)))) {
            revert SafeTransferFailed(tokenAddr);
        }
    }

    function _safeTransferFrom(
        address tokenAddr,
        address from,
        address to,
        uint256 value
    ) private {
        (bool success, bytes memory data) = tokenAddr.call(
            abi.encodeWithSelector(
                IERC20Minimal.transferFrom.selector,
                from,
                to,
                value
            )
        );
        if (!success || (data.length != 0 && !abi.decode(data, (bool)))) {
            revert SafeTransferFailed(tokenAddr);
        }
    }
}
