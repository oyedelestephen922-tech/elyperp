// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// Test-only tokens. Never deployed by the deploy scripts.
contract TestToken is ERC20 {
    constructor() ERC20("Test EPERP", "tEPERP") {
        _mint(msg.sender, 1_000_000_000 ether);
    }
}

/// Takes a 1% fee on every transfer, to test fee-on-transfer handling.
contract FeeToken is ERC20 {
    constructor() ERC20("Fee Token", "FEE") {
        _mint(msg.sender, 1_000_000 ether);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 fee = value / 100;
            super._update(from, address(0xdead), fee);
            super._update(from, to, value - fee);
        } else {
            super._update(from, to, value);
        }
    }
}
