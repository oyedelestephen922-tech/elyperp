# Elyperp Intelligence registry

`ElyperpIntelRegistry` is a small contract on Elysium (chain ID 99901, Kinetiq's L2 on HyperEVM, gas in HYPE) that keeps a public record of the token scans shown on [elyperp.xyz/intelligence](https://www.elyperp.xyz/intelligence).

For each token it stores the latest scan: a **hash of the Agent SI report**, the **risk tier** (HAZARD … FORTIFIED) and **when the data was read**. Every scan is also emitted as a `ScanPublished` event. The SI Score number and the full report are not stored on-chain; anyone can fetch the report from Agent SI and check it against the hash.

- No funds, no token, no upgrade mechanism.
- Only addresses the owner approves as **publishers** can write. Elyperp's server is the publisher.
- A newer scan can never be overwritten by an older one.
- The owner can add or remove publishers, pause publishing, and hand ownership over (two steps).

## Three addresses, three roles

| Role | What it is | Where its key lives |
|---|---|---|
| **Deployer** | Pays the deploy gas in HYPE. Has no power afterwards. | `contracts/.env` on your computer, only while deploying. Delete it from `.env` afterwards |
| **Owner** | Your own wallet. Controls publishers and pause. | Your wallet (MetaMask, Rabby…). Only its address goes in `.env` |
| **Publisher** | A new key used only by Elyperp's server to write scans. | Vercel env `ELYPERP_PUBLISHER_KEY` (server only) |

Use a **fresh wallet** for the publisher and fund it with a little HYPE on Elysium (0.01 HYPE lasts a long time: gas is around 0.5 gwei). Never use your main wallet's key for it. HYPE reaches Elysium through [Kinetiq's bridge](https://elysium.kinetiq.xyz/bridge) from HyperEVM.

## Deploy and verify (from VS Code's terminal)

```bash
cd contracts
npm install
cp .env.example .env        # fill in DEPLOYER_PRIVATE_KEY, OWNER_ADDRESS, PUBLISHER_ADDRESS
npm test                    # 9 tests on a local chain
npm run deploy              # deploys to Elysium and verifies on the Elysium explorer
```

The deploy prints the contract address and an explorer link. If verification doesn't finish, retry:

```bash
npm run verify -- <contract address> <owner address> <publisher address>
```

or verify by hand:

```bash
npm run verify:files -- <contract address>
```

This writes `verify/ElyperpIntelRegistry.standard-input.json` and prints the compiler version and constructor arguments. Open the printed explorer link, choose **Solidity (Standard JSON input)**, and upload the file.

## Switch it on in Elyperp

In Vercel → Project `elyperp` → Settings → Environment Variables (Production):

- `NEXT_PUBLIC_INTEL_REGISTRY` = the contract address
- `ELYPERP_PUBLISHER_KEY` = the publisher wallet's private key (mark it **Sensitive**)

Then redeploy. `NEXT_PUBLIC_` values are built into the site, so a redeploy is required. From then on, each finished scan is recorded after the user gets their report, and the report page shows an **Elysium record** section.

The server limits its own spending:
- It skips a scan already on-chain or older than the one stored.
- It re-records a token at most every 6 hours unless the tier changed.
- It sends at most 30 transactions an hour per server instance.
- It stops if the publisher has less than 0.001 HYPE.

## Report hash

```
keccak256(utf8("agentsi:v1|" + id + "|" + chain + "|" + token + "|" + createdAt + "|" + score.points + "|" + score.tier))
```

`chain` is Agent SI's chain id in lowercase. EVM token addresses are lowercase; other chains use the address as written. Values come from `GET https://agentsi.site/api/report/<token>?chain=<chain>`. Code: `src/lib/intel/registry.ts`.

## Admin calls

Use the Elysium explorer's **Write contract** tab (https://elysium.kinetiq.xyz/explorer) while connected with the owner wallet:
- `setPublisher(address, bool)` adds or removes a publisher (for example, when rotating the server key).
- `setPaused(bool)` pauses or resumes publishing.
- `transferOwnership(address)`, then `acceptOwnership()` from the new owner, moves ownership.

## Launch kit: ElyperpTokenLock and ElyperpRewards

Two contracts for the $EPERP launch. Both work with any ERC-20, so they can be deployed before $EPERP exists.

```bash
cd contracts
npm run deploy:launch-kit     # deploys + verifies both on Elysium; needs DEPLOYER_PRIVATE_KEY and OWNER_ADDRESS in .env
```

About 2.4M gas for both (≈0.0012 HYPE at 0.5 gwei).

### ElyperpTokenLock: public, unstoppable vesting

- `createLock(token, beneficiary, amount, start, cliff, duration, label)`: approve the token first. Nothing unlocks before `start + cliff`; after that it unlocks in a straight line until `start + duration`. A plain time lock is `cliff == duration`.
- `claim(lockId)`: the beneficiary takes what has unlocked so far. `transferBeneficiary(lockId, newWallet)` moves the lock.
- **No owner, admin, pause or early withdrawal.** Once locked, no one (including you) can take the tokens out early. Holders can check this on the explorer, which is the point.
- Reads: `getLock`, `vestedAmount`, `releasable`, `locksOf(beneficiary)`, `locksForToken(token)`, `lockCount`.
- Example: lock a 90-day team allocation with a 30-day cliff: `start` = now (unix seconds), `cliff` = 2592000, `duration` = 7776000.

### ElyperpRewards: reward rounds paid as claims

1. Make a CSV of `address,amount` (whole tokens), then run `npm run make-round -- rewards.csv round-1`. It writes `rounds/round-1.json` with the Merkle root, the total in base units, and each wallet's proof. Publish that file (e.g. on elyperp.xyz) so wallets can claim.
2. From the owner wallet, approve the total, then call `createRound(token, merkleRoot, total, deadline, uri)` on the explorer's Write tab. `deadline` is unix seconds and must be at least a day away; `uri` links the published file.
3. Each wallet calls `claim(roundId, index, account, amount, proof)` (values from the JSON). Anyone may submit a claim, but tokens always go to the listed account, and each entry can be claimed once.
4. After the deadline, the owner may `reclaim(roundId, to)` whatever wasn't claimed. Before the deadline the owner can't touch a round's tokens.

Leaves use OpenZeppelin's StandardMerkleTree with `["uint256","address","uint256"]`. The owner role uses a two-step transfer (`transferOwnership`, then `acceptOwnership`).

## Deployed

- **ElyperpIntelRegistry (Elysium mainnet):** `0xe934d2931bcc8abd6c6a235ec7ac5d004e55984e`, deployed and verified Nov 30, 2026 ([explorer](https://elysium.kinetiq.xyz/explorer/address/0xe934d2931bcc8abd6c6a235ec7ac5d004e55984e?tab=contract)). Owner `0x62d3f49cb80baee5a3a909a424cb986dcc801695`, publisher `0x5D311b4Df0709768285FD5a79506Cd0E4247C08b`.
- **ElyperpTokenLock:** `0xaf74a7e0450de3a6e99ed5eed0ffb3bb2d8c8708`, deployed and verified Nov 30, 2026 ([explorer](https://elysium.kinetiq.xyz/explorer/address/0xaf74a7e0450de3a6e99ed5eed0ffb3bb2d8c8708?tab=contract)). No owner.
- **ElyperpRewards:** `0xe13b12220a194c95436388b5b2bcb45596c88332`, deployed and verified Nov 30, 2026 ([explorer](https://elysium.kinetiq.xyz/explorer/address/0xe13b12220a194c95436388b5b2bcb45596c88332?tab=contract)). Owner `0x62d3f49cb80baee5a3a909a424cb986dcc801695`.

## History

The first registry was deployed on Robinhood Chain on Nov 17, 2026 while Elyperp ran there. It recorded no scans and is no longer used; Vercel keeps it as `OLD_INTEL_REGISTRY_ROBINHOOD`. It has the same address as the Elysium one, because the same deployer created both as its first transaction on each chain.
