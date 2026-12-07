// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MockTUSD8
/// @notice Local 6-decimal ERC-20 test token mimicking QDay Aevum tUSD8 (with optional reentrancy hook for security tests).
contract MockTUSD8 {
    string public constant name = "Test USD8";
    string public constant symbol = "tUSD8";
    uint8 public constant decimals = 6;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    // Optional reentrancy hook for adversarial testing
    address public reenterTarget;
    bytes public reenterCalldata;
    bool public triggerReenterOnTransfer;
    bool public lastReenterSuccess;
    bytes public lastReenterReturnData;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function mint(address to, uint256 amount) external {
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function setReentrancyAttack(address target, bytes calldata data, bool enabled) external {
        reenterTarget = target;
        reenterCalldata = data;
        triggerReenterOnTransfer = enabled;
        lastReenterSuccess = false;
        lastReenterReturnData = "";
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "INSUFFICIENT_BALANCE");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);

        if (triggerReenterOnTransfer && reenterTarget != address(0)) {
            triggerReenterOnTransfer = false;
            (bool ok, bytes memory ret) = reenterTarget.call(reenterCalldata);
            lastReenterSuccess = ok;
            lastReenterReturnData = ret;
        }
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(balanceOf[from] >= amount, "INSUFFICIENT_BALANCE");
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "INSUFFICIENT_ALLOWANCE");
        allowance[from][msg.sender] = allowed - amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}
