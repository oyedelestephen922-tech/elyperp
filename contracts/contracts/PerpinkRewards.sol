// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {BitMaps} from "@openzeppelin/contracts/utils/structs/BitMaps.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title Perpink Rewards
 * @notice Reward rounds paid as claims. For each round the owner publishes a Merkle root of
 *         (index, account, amount) entries and deposits the full total up front. Each listed
 *         account claims its own amount; anyone may submit a claim for an account, but the
 *         tokens always go to that account.
 *
 *         Tokens deposited for a round can only leave as claims until the round's deadline.
 *         After the deadline the owner may reclaim what was never claimed.
 *
 *         Leaves use OpenZeppelin's StandardMerkleTree encoding with types
 *         ["uint256","address","uint256"]: keccak256(bytes.concat(keccak256(abi.encode(index, account, amount)))).
 *         `scripts/make-round.ts` builds the root and every proof from a CSV.
 */
contract PerpinkRewards is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using BitMaps for BitMaps.BitMap;

    uint64 public constant MIN_CLAIM_WINDOW = 1 days;
    uint256 public constant MAX_URI_LENGTH = 200;

    struct Round {
        IERC20 token;
        bytes32 merkleRoot;
        uint128 total; // deposited
        uint128 claimed; // paid out so far
        uint64 deadline; // claims accepted until this time (unix seconds)
        bool reclaimed;
        string uri; // where the full list is published (IPFS, GitHub, the Perpink site)
    }

    Round[] private _rounds;
    mapping(uint256 => BitMaps.BitMap) private _claimedBits;

    event RoundCreated(uint256 indexed roundId, address indexed token, bytes32 merkleRoot, uint256 total, uint64 deadline, string uri);
    event Claimed(uint256 indexed roundId, uint256 indexed index, address indexed account, uint256 amount);
    event Reclaimed(uint256 indexed roundId, address indexed to, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error EmptyRoot();
    error BadDeadline();
    error UriTooLong();
    error UnknownRound();
    error RoundClosed();
    error AlreadyClaimed();
    error InvalidProof();
    error RoundStillOpen();
    error AlreadyReclaimed();
    error Overpaid();
    error AmountTooLarge();
    error ReceivedLessThanTotal(uint256 received, uint256 total);

    constructor(address initialOwner) Ownable(initialOwner) {}

    // ---------------------------------------------------------------- owner

    /**
     * @notice Open a round and deposit its full total from the caller (approve first).
     *         `total` must be the sum of all amounts in the tree; the contract will never pay
     *         out more than it received for the round.
     */
    function createRound(IERC20 token, bytes32 merkleRoot, uint256 total, uint64 deadline, string calldata uri)
        external
        onlyOwner
        nonReentrant
        returns (uint256 roundId)
    {
        if (address(token) == address(0)) revert ZeroAddress();
        if (merkleRoot == bytes32(0)) revert EmptyRoot();
        if (total == 0) revert ZeroAmount();
        if (deadline < block.timestamp + MIN_CLAIM_WINDOW) revert BadDeadline();
        if (bytes(uri).length > MAX_URI_LENGTH) revert UriTooLong();

        uint256 before = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), total);
        uint256 received = token.balanceOf(address(this)) - before;
        if (received != total) revert ReceivedLessThanTotal(received, total); // fee-on-transfer tokens would leave the round short
        if (received > type(uint128).max) revert AmountTooLarge();

        roundId = _rounds.length;
        _rounds.push(Round({token: token, merkleRoot: merkleRoot, total: uint128(total), claimed: 0, deadline: deadline, reclaimed: false, uri: uri}));
        emit RoundCreated(roundId, address(token), merkleRoot, total, deadline, uri);
    }

    /// @notice After the deadline, send everything unclaimed in a round to `to`.
    function reclaim(uint256 roundId, address to) external onlyOwner nonReentrant returns (uint256 amount) {
        Round storage r = _get(roundId);
        if (block.timestamp <= r.deadline) revert RoundStillOpen();
        if (r.reclaimed) revert AlreadyReclaimed();
        if (to == address(0)) revert ZeroAddress();
        r.reclaimed = true;
        amount = uint256(r.total) - r.claimed;
        if (amount > 0) r.token.safeTransfer(to, amount);
        emit Reclaimed(roundId, to, amount);
    }

    // ---------------------------------------------------------------- claims

    function claim(uint256 roundId, uint256 index, address account, uint256 amount, bytes32[] calldata proof)
        external
        nonReentrant
    {
        Round storage r = _get(roundId);
        if (block.timestamp > r.deadline || r.reclaimed) revert RoundClosed();
        if (_claimedBits[roundId].get(index)) revert AlreadyClaimed();
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(index, account, amount))));
        if (!MerkleProof.verifyCalldata(proof, r.merkleRoot, leaf)) revert InvalidProof();
        if (uint256(r.claimed) + amount > r.total) revert Overpaid();

        _claimedBits[roundId].set(index);
        r.claimed += uint128(amount);
        r.token.safeTransfer(account, amount);
        emit Claimed(roundId, index, account, amount);
    }

    // ---------------------------------------------------------------- read

    function roundCount() external view returns (uint256) {
        return _rounds.length;
    }

    function getRound(uint256 roundId) external view returns (Round memory) {
        return _get(roundId);
    }

    function isClaimed(uint256 roundId, uint256 index) external view returns (bool) {
        _get(roundId);
        return _claimedBits[roundId].get(index);
    }

    function _get(uint256 roundId) private view returns (Round storage) {
        if (roundId >= _rounds.length) revert UnknownRound();
        return _rounds[roundId];
    }
}
