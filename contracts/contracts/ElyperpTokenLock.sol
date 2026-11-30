// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title Elyperp Token Lock
 * @notice Public, unstoppable token locks with linear vesting.
 *
 *         Anyone can lock any ERC-20 for a beneficiary. Nothing is released before
 *         `start + cliff`; from then until `start + duration` the amount unlocks in a
 *         straight line, and the beneficiary claims whatever has unlocked so far.
 *
 *         There is NO owner, admin, pause or early-withdraw function: once tokens are
 *         locked, no one (not the creator, not Elyperp) can take them out ahead of
 *         schedule. This is what lets holders verify that a team allocation can't be
 *         dumped. Built for $EPERP, usable for any token.
 */
contract ElyperpTokenLock is ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// Upper bound on a lock's length, to catch unit mistakes (seconds vs ms).
    uint64 public constant MAX_DURATION = 20 * 365 days;
    uint256 public constant MAX_LABEL_LENGTH = 64;

    struct Lock {
        IERC20 token;
        address beneficiary;
        address creator;
        uint128 amount; // total locked (what actually arrived)
        uint128 claimed; // released so far
        uint64 start; // vesting clock start (unix seconds)
        uint64 cliff; // seconds after start before anything unlocks
        uint64 duration; // seconds after start when everything is unlocked
        string label; // e.g. "EPERP team allocation"
    }

    Lock[] private _locks;
    mapping(address => uint256[]) private _byBeneficiary;
    mapping(address => uint256[]) private _byToken;

    event LockCreated(
        uint256 indexed lockId,
        address indexed token,
        address indexed beneficiary,
        address creator,
        uint256 amount,
        uint64 start,
        uint64 cliff,
        uint64 duration,
        string label
    );
    event Claimed(uint256 indexed lockId, address indexed beneficiary, uint256 amount);
    event BeneficiaryChanged(uint256 indexed lockId, address indexed from, address indexed to);

    error ZeroAddress();
    error ZeroAmount();
    error BadSchedule();
    error LabelTooLong();
    error UnknownLock();
    error NotBeneficiary();
    error NothingToClaim();
    error AmountTooLarge();

    // ---------------------------------------------------------------- write

    /**
     * @notice Lock `amount` of `token` for `beneficiary`. Pulls the tokens from the caller
     *         (approve this contract first). Fee-on-transfer tokens are recorded at the
     *         amount that actually arrived.
     * @param start     Vesting start (unix seconds). Use the current time for "now".
     * @param cliff     Seconds after start before anything unlocks (0 = none).
     * @param duration  Seconds after start until fully unlocked. Must be >= cliff and > 0.
     *                  A pure time lock (all at once) is cliff == duration.
     */
    function createLock(
        IERC20 token,
        address beneficiary,
        uint256 amount,
        uint64 start,
        uint64 cliff,
        uint64 duration,
        string calldata label
    ) external nonReentrant returns (uint256 lockId) {
        if (address(token) == address(0) || beneficiary == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (duration == 0 || cliff > duration || duration > MAX_DURATION) revert BadSchedule();
        if (bytes(label).length > MAX_LABEL_LENGTH) revert LabelTooLong();

        uint256 before = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = token.balanceOf(address(this)) - before;
        if (received == 0) revert ZeroAmount();
        if (received > type(uint128).max) revert AmountTooLarge();

        lockId = _locks.length;
        _locks.push(
            Lock({
                token: token,
                beneficiary: beneficiary,
                creator: msg.sender,
                amount: uint128(received),
                claimed: 0,
                start: start,
                cliff: cliff,
                duration: duration,
                label: label
            })
        );
        _byBeneficiary[beneficiary].push(lockId);
        _byToken[address(token)].push(lockId);
        emit LockCreated(lockId, address(token), beneficiary, msg.sender, received, start, cliff, duration, label);
    }

    /// @notice Send everything unlocked so far to the beneficiary. Only the beneficiary can call.
    function claim(uint256 lockId) external nonReentrant returns (uint256 amount) {
        Lock storage l = _get(lockId);
        if (msg.sender != l.beneficiary) revert NotBeneficiary();
        amount = _releasable(l);
        if (amount == 0) revert NothingToClaim();
        l.claimed += uint128(amount);
        l.token.safeTransfer(l.beneficiary, amount);
        emit Claimed(lockId, l.beneficiary, amount);
    }

    /// @notice Move a lock to a new beneficiary (e.g. a safer wallet). Only the current beneficiary.
    function transferBeneficiary(uint256 lockId, address to) external {
        Lock storage l = _get(lockId);
        if (msg.sender != l.beneficiary) revert NotBeneficiary();
        if (to == address(0)) revert ZeroAddress();
        emit BeneficiaryChanged(lockId, l.beneficiary, to);
        l.beneficiary = to;
        _byBeneficiary[to].push(lockId);
    }

    // ---------------------------------------------------------------- read

    function lockCount() external view returns (uint256) {
        return _locks.length;
    }

    function getLock(uint256 lockId) external view returns (Lock memory) {
        return _get(lockId);
    }

    /// Unlocked so far (claimed or not).
    function vestedAmount(uint256 lockId) public view returns (uint256) {
        return _vested(_get(lockId), block.timestamp);
    }

    /// Unlocked and not yet claimed.
    function releasable(uint256 lockId) external view returns (uint256) {
        return _releasable(_get(lockId));
    }

    /// Lock ids ever assigned to `beneficiary` (includes locks later moved away; check getLock).
    function locksOf(address beneficiary) external view returns (uint256[] memory) {
        return _byBeneficiary[beneficiary];
    }

    function locksForToken(address token) external view returns (uint256[] memory) {
        return _byToken[token];
    }

    // ---------------------------------------------------------------- internal

    function _get(uint256 lockId) private view returns (Lock storage) {
        if (lockId >= _locks.length) revert UnknownLock();
        return _locks[lockId];
    }

    function _releasable(Lock storage l) private view returns (uint256) {
        return _vested(l, block.timestamp) - l.claimed;
    }

    function _vested(Lock storage l, uint256 t) private view returns (uint256) {
        if (t < uint256(l.start) + l.cliff) return 0;
        uint256 elapsed = t - l.start;
        if (elapsed >= l.duration) return l.amount;
        return (uint256(l.amount) * elapsed) / l.duration;
    }
}
