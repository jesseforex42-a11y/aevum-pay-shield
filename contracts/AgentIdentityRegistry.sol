// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AgentIdentityRegistry (ERC-8004-Inspired Autonomous Agent Identity & Trust Registry)
/// @author AlphaRail Studio (@jesseforex42-a11y)
/// @notice Registers autonomous AI agents on QDay Aevum with capability metadata, owner authority,
///         authorized vault feedback channels, and bounded on-chain trust scores (0 - 10,000 bps).
contract AgentIdentityRegistry {
    struct AgentIdentity {
        uint256 agentId;
        address owner;
        string name;
        string metadataURI;
        bytes32 capabilityHash;
        uint16 trustScore; // 0..10000 basis points (5000 = 50.00% baseline)
        uint64 registeredAt;
        bool active;
    }

    uint16 public constant INITIAL_TRUST_SCORE = 5000;
    uint16 public constant MAX_TRUST_SCORE = 10000;

    uint256 private _nextAgentId = 1;
    mapping(uint256 => AgentIdentity) private _agents;
    mapping(address => uint256[]) private _ownerAgents;
    mapping(uint256 => mapping(address => bool)) public isVaultAuthorized;

    error AgentDoesNotExist(uint256 agentId);
    error NotAgentOwner(uint256 agentId, address caller);
    error NotAuthorizedTrustReporter(uint256 agentId, address caller);
    error EmptyAgentName();
    error ZeroAddress();

    event AgentRegistered(
        uint256 indexed agentId,
        address indexed owner,
        string name,
        string metadataURI,
        bytes32 capabilityHash,
        uint64 registeredAt
    );
    event AgentMetadataUpdated(
        uint256 indexed agentId,
        string metadataURI,
        bytes32 capabilityHash
    );
    event AgentStatusChanged(uint256 indexed agentId, bool active);
    event AgentOwnershipTransferred(
        uint256 indexed agentId,
        address indexed previousOwner,
        address indexed newOwner
    );
    event VaultAuthorizationUpdated(
        uint256 indexed agentId,
        address indexed vault,
        bool authorized
    );
    event TrustSignalRecorded(
        uint256 indexed agentId,
        address indexed reporter,
        int16 delta,
        uint16 newTrustScore,
        bytes32 evidenceHash
    );

    modifier onlyExistingAgent(uint256 agentId) {
        if (_agents[agentId].owner == address(0)) revert AgentDoesNotExist(agentId);
        _;
    }

    modifier onlyAgentOwner(uint256 agentId) {
        address owner = _agents[agentId].owner;
        if (owner == address(0)) revert AgentDoesNotExist(agentId);
        if (msg.sender != owner) revert NotAgentOwner(agentId, msg.sender);
        _;
    }

    /// @notice Register a new autonomous AI agent identity.
    function registerAgent(
        string calldata name,
        string calldata metadataURI,
        bytes32 capabilityHash
    ) external returns (uint256 agentId) {
        if (bytes(name).length == 0) revert EmptyAgentName();

        agentId = _nextAgentId++;
        uint64 ts = uint64(block.timestamp);

        _agents[agentId] = AgentIdentity({
            agentId: agentId,
            owner: msg.sender,
            name: name,
            metadataURI: metadataURI,
            capabilityHash: capabilityHash,
            trustScore: INITIAL_TRUST_SCORE,
            registeredAt: ts,
            active: true
        });

        _ownerAgents[msg.sender].push(agentId);

        emit AgentRegistered(
            agentId,
            msg.sender,
            name,
            metadataURI,
            capabilityHash,
            ts
        );
    }

    /// @notice Update an agent's capability URI and hash.
    function updateAgentMetadata(
        uint256 agentId,
        string calldata metadataURI,
        bytes32 capabilityHash
    ) external onlyAgentOwner(agentId) {
        AgentIdentity storage agent = _agents[agentId];
        agent.metadataURI = metadataURI;
        agent.capabilityHash = capabilityHash;

        emit AgentMetadataUpdated(agentId, metadataURI, capabilityHash);
    }

    /// @notice Activate or deactivate an agent globally across all vaults.
    function setAgentActive(
        uint256 agentId,
        bool active
    ) external onlyAgentOwner(agentId) {
        _agents[agentId].active = active;
        emit AgentStatusChanged(agentId, active);
    }

    /// @notice Transfer agent ownership to a new controller address.
    function transferAgentOwnership(
        uint256 agentId,
        address newOwner
    ) external onlyAgentOwner(agentId) {
        if (newOwner == address(0)) revert ZeroAddress();
        address prevOwner = _agents[agentId].owner;
        _agents[agentId].owner = newOwner;
        _ownerAgents[newOwner].push(agentId);

        emit AgentOwnershipTransferred(agentId, prevOwner, newOwner);
    }

    /// @notice Authorize a payment vault to emit trust score signals for this agent.
    function setVaultAuthorization(
        uint256 agentId,
        address vault,
        bool authorized
    ) external onlyAgentOwner(agentId) {
        if (vault == address(0)) revert ZeroAddress();
        isVaultAuthorized[agentId][vault] = authorized;
        emit VaultAuthorizationUpdated(agentId, vault, authorized);
    }

    /// @notice Record a positive or negative trust signal from the agent owner or an authorized vault.
    function recordTrustSignal(
        uint256 agentId,
        int16 delta,
        bytes32 evidenceHash
    ) external onlyExistingAgent(agentId) {
        AgentIdentity storage agent = _agents[agentId];
        if (
            msg.sender != agent.owner && !isVaultAuthorized[agentId][msg.sender]
        ) {
            revert NotAuthorizedTrustReporter(agentId, msg.sender);
        }

        int256 nextScore = int256(uint256(agent.trustScore)) + int256(delta);
        if (nextScore < 0) nextScore = 0;
        if (nextScore > int256(uint256(MAX_TRUST_SCORE))) {
            nextScore = int256(uint256(MAX_TRUST_SCORE));
        }

        agent.trustScore = uint16(uint256(nextScore));
        emit TrustSignalRecorded(
            agentId,
            msg.sender,
            delta,
            agent.trustScore,
            evidenceHash
        );
    }

    function getAgent(
        uint256 agentId
    ) external view onlyExistingAgent(agentId) returns (AgentIdentity memory) {
        return _agents[agentId];
    }

    function isAgentActive(uint256 agentId) external view returns (bool) {
        return _agents[agentId].owner != address(0) && _agents[agentId].active;
    }

    function ownerOf(uint256 agentId) external view returns (address) {
        address owner = _agents[agentId].owner;
        if (owner == address(0)) revert AgentDoesNotExist(agentId);
        return owner;
    }

    function getAgentsByOwner(
        address owner
    ) external view returns (uint256[] memory) {
        return _ownerAgents[owner];
    }

    function totalAgents() external view returns (uint256) {
        return _nextAgentId - 1;
    }
}
