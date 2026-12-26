# Perpink contracts on Ink

Three small contracts on **Ink mainnet** (chain ID 57073, Kraken's OP Stack L2, gas paid in ETH). Explorer: [explorer.inkonchain.com](https://explorer.inkonchain.com).

| Contract | What it does | Owner |
|---|---|---|
| `PerpinkIntelRegistry` | Public record of the token scans shown on Perpink Intelligence | Your owner wallet |
| `PerpinkTokenLock` | Locks tokens with a cliff and linear vesting; nobody can pull them early | None |
| `PerpinkRewards` | Reward rounds paid as Merkle claims | Your owner wallet |

## Three wallets, three roles

Make **three new wallets** for Ink. Don't reuse the Elysium ones.

| Role | What it is | Where its key lives |
|---|---|---|
| **Deployer** | Pays the deploy gas in ETH on Ink. Has no power afterwards. | `contracts/.env` on your computer, only while deploying. Delete it from `.env` afterwards |
| **Owner** | Your wallet. Controls publishers, pause and reward rounds. | Your wallet app (MetaMask, Rabby…). Only its address goes in `.env` |
| **Publisher** | A key used only by Perpink's server to record scans. | Vercel env `PERPINK_PUBLISHER_KEY` (server only, Sensitive) |

Fund the **deployer** with about 0.0005 ETH on Ink and the **publisher** with about 0.001 ETH on Ink. Ink gas is very cheap, so these last a long time. Never use your main wallet's key for either.

## Deploy and verify all three (from VS Code's terminal)

```bash
cd contracts
npm install
copy .env.example .env      # Windows (cp on Mac/Linux). Fill in DEPLOYER_PRIVATE_KEY, OWNER_ADDRESS, PUBLISHER_ADDRESS
npm test                    # 18 tests on a local chain
npm run deploy              # deploys all three to Ink mainnet and verifies them on the Ink explorer
```

The deploy checks it's on chain 57073, checks the owner and publisher on-chain, saves the addresses to `deployments/ink.json`, verifies each contract, and ends with a **RESULT** block (addresses only). Optional practice run on testnet first: `npm run deploy:sepolia`.

Verification tries the Ink explorer first. Its API sits behind a bot check that sometimes refuses scripts, so the deploy then verifies through [Sourcify](https://sourcify.dev), which supports Ink. If a contract still isn't verified, retry one:

```bash
npm run verify -- PerpinkRewards <contract address>
```

or verify by hand:

```bash
npm run verify:files -- PerpinkRewards <contract address>
```

This writes `verify/<Contract>.standard-input.json` and prints the compiler version and constructor arguments. Open the printed explorer link, choose **Solidity (Standard JSON input)**, and upload the file.

## Switch the registry on in Perpink

In Vercel → Settings → Environment Variables (Production):

- `NEXT_PUBLIC_INTEL_REGISTRY` = the `PerpinkIntelRegistry` address
- `PERPINK_PUBLISHER_KEY` = the publisher wallet's private key (mark it **Sensitive**)

Then redeploy. `NEXT_PUBLIC_` values are built into the site, so a redeploy is required. From then on, each finished scan is recorded after the user gets their report, and the report page shows an **Ink record** section.

The server limits its own spending:
- It skips a scan already on-chain or older than the one stored.
- It re-records a token at most every 6 hours unless the tier changed.
- It sends at most 30 transactions an hour per server instance.
- It stops if the publisher has less than 0.0001 ETH.

## PerpinkIntelRegistry

For each token it stores the latest scan: a **hash of the Agent SI report**, the **risk tier** (HAZARD … FORTIFIED) and **when the data was read**. Every scan is also emitted as a `ScanPublished` event. The full report is not stored on-chain; anyone can fetch it from Agent SI and check it against the hash.

- No funds, no token, no upgrade mechanism.
- Only addresses the owner approves as **publishers** can write.
- A newer scan can never be overwritten by an older one.

Report hash:

```
keccak256(utf8("agentsi:v1|" + id + "|" + chain + "|" + token + "|" + createdAt + "|" + score.points + "|" + score.tier))
```

`chain` is Agent SI's chain id in lowercase. EVM token addresses are lowercase; other chains use the address as written. Values come from `GET https://agentsi.site/api/report/<token>?chain=<chain>`. Code: `src/lib/intel/registry.ts`.

Admin calls, from the explorer's **Write contract** tab while connected with the owner wallet:
- `setPublisher(address, bool)` adds or removes a publisher (for example, when rotating the server key).
- `setPaused(bool)` pauses or resumes publishing.
- `transferOwnership(address)`, then `acceptOwnership()` from the new owner, moves ownership.

## PerpinkTokenLock: public, unstoppable vesting

- `createLock(token, beneficiary, amount, start, cliff, duration, label)`: approve the token first. Nothing unlocks before `start + cliff`; after that it unlocks in a straight line until `start + duration`. A plain time lock is `cliff == duration`.
- `claim(lockId)`: the beneficiary takes what has unlocked so far. `transferBeneficiary(lockId, newWallet)` moves the lock.
- **No owner, admin, pause or early withdrawal.** Once locked, no one (including you) can take the tokens out early.
- Reads: `getLock`, `vestedAmount`, `releasable`, `locksOf(beneficiary)`, `locksForToken(token)`, `lockCount`.
- Example: a 90-day team allocation with a 30-day cliff: `start` = now (unix seconds), `cliff` = 2592000, `duration` = 7776000.

## PerpinkRewards: reward rounds paid as claims

1. Make a CSV of `address,amount` (whole tokens), then run `npm run make-round -- rewards.csv round-1`. It writes `rounds/round-1.json` with the Merkle root, the total in base units, and each wallet's proof. Publish that file so wallets can claim.
2. From the owner wallet, approve the total, then call `createRound(token, merkleRoot, total, deadline, uri)` on the explorer's Write tab. `deadline` is unix seconds and must be at least a day away; `uri` links the published file.
3. Each wallet calls `claim(roundId, index, account, amount, proof)` (values from the JSON). Anyone may submit a claim, but tokens always go to the listed account, and each entry can be claimed once.
4. After the deadline, the owner may `reclaim(roundId, to)` whatever wasn't claimed. Before the deadline the owner can't touch a round's tokens.

Leaves use OpenZeppelin's StandardMerkleTree with `["uint256","address","uint256"]`. The owner role uses a two-step transfer.

## Deployed on Ink

Deployed Dec 26, 2026 from new wallets (deployer `0x2976…1592`). All three are verified on [Sourcify](https://sourcify.dev) with an exact match (creation and runtime bytecode). Addresses are also in `deployments/ink.json`.

| Contract | Address | Owner |
|---|---|---|
| PerpinkIntelRegistry | [`0x0ba1c2b3f5720f5b0255fbe06ed15e2766193b0c`](https://explorer.inkonchain.com/address/0x0ba1c2b3f5720f5b0255fbe06ed15e2766193b0c?tab=contract) | `0xfabde890752376b9BCFeCEA97659f826f922222B`; publisher `0x790C3282BB60db2d330055505091E9Daf54760D6` |
| PerpinkTokenLock | [`0x6f60477710c841457f0b0e5306c0999424f5bb03`](https://explorer.inkonchain.com/address/0x6f60477710c841457f0b0e5306c0999424f5bb03?tab=contract) | none |
| PerpinkRewards | [`0xcfacad3c58d27e6045100a169f4b25c004f420fc`](https://explorer.inkonchain.com/address/0xcfacad3c58d27e6045100a169f4b25c004f420fc?tab=contract) | `0xfabde890752376b9BCFeCEA97659f826f922222B` |

The contracts were compiled on Windows, so the source files had CRLF line endings. To reproduce the exact bytecode (and metadata hash), compile with CRLF line endings in `contracts/*.sol`.

## History

Before Perpink, the project was Elyperp on Kinetiq's Elysium (chain 99901). Its contracts there (`ElyperpIntelRegistry` 0xe934…984e, `ElyperpTokenLock` 0xaf74…8708, `ElyperpRewards` 0xe13b…8332) stay on Elysium but are no longer used by the site.
