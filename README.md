# Perpink

Perps exchange frontend for the Ink ecosystem, live at https://www.elyperp.xyz (the domain from its Elyperp days). Orders execute on Hyperliquid (HyperCore) mainnet: crypto perps plus stock, index, commodity and FX perps from HIP-3 builder dexes. Wallets connect on Ink mainnet (Kraken's OP Stack L2, chain 57073, gas in ETH).

Also: a landing page, legal pages (terms, privacy, risk), and the Intelligence page (token checks by Agent SI, recorded on an Ink contract).

Non-custodial. No backend secrets. Orders are signed in the browser and sent straight to Hyperliquid.

## Stack

Next.js 15, TypeScript, Tailwind 4, wagmi 3 / viem, [@nktkas/hyperliquid](https://github.com/nktkas/hyperliquid), TradingView Lightweight Charts, zustand, vitest.

## Setup

Needs Node 22.12+.

```bash
npm install
cp .env.example .env.local      # Windows: copy .env.example .env.local
npm run dev                     # http://localhost:3000
```

Other scripts:

```bash
npm test                        # unit tests
npm run live-check mainnet      # read-only check against the live API (or testnet)
npm run build && npm start
```

## Env

| Var | Default | |
|---|---|---|
| `NEXT_PUBLIC_HL_NETWORK` | `mainnet` | `mainnet` or `testnet`. Ink follows it (57073 or Ink Sepolia 763373). |
| `NEXT_PUBLIC_INK_CHAIN_ID` / `_CHAIN_NAME` / `_RPC_URL` / `_EXPLORER_URL` | Ink's public values | Override only if needed (e.g. an Alchemy RPC for heavy traffic). Mainnet RPC `https://rpc-gel.inkonchain.com`, explorer `https://explorer.inkonchain.com`. |
| `NEXT_PUBLIC_SITE_URL` | `https://www.elyperp.xyz` | The site's address for link previews. Change it when Perpink gets its own domain. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | empty | WalletConnect is off unless set |
| `NEXT_PUBLIC_X_URL` / `NEXT_PUBLIC_TELEGRAM_URL` | X: x.com/elyperp | Footer links; the link-preview @handle follows the X link. Telegram hidden when empty. |
| `NEXT_PUBLIC_INTEL_REGISTRY` | empty | Address of `PerpinkIntelRegistry` on Ink. Empty = no on-chain scan record. |
| `PERPINK_PUBLISHER_KEY` | empty | **Server only, mark Sensitive.** Registry publisher key. Never prefix with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_TOKEN_ADDRESS` / `_SYMBOL` / `_BUY_URL` | empty | Shows a token's contract address on the home page. Hidden when empty. |
| `TESTNET_PRIVATE_KEY` | | only for `scripts/testnet-trade.ts` |

## How it works

- **Markets.** `perpDexs`, `allPerpMetas`, `perpCategories`, `spotMeta`, plus one `allDexsAssetCtxs` websocket snapshot. That's a fixed number of calls no matter how many dexes exist (testnet has ~280). The list refreshes every 5 min, so new listings show up on their own. HIP-3 asset id = `100000 + dexIndex * 10000 + index`.
- **Prices.** The all-dex stream pushes every ~12s; the market you're on also uses `activeAssetCtx` (~1s). If nothing arrives for 30s, prices are marked stale.
- **Account.** `allDexsClearinghouseState`, `orderUpdates` and `userFills` over websocket, with http polling as a fallback.
- **Signing.** The wallet signs `approveAgent` once for a key generated in the browser. That key signs orders and can't withdraw. No seed phrase or private key is ever asked for.
- **Orders.** Market (IOC with a slippage cap), limit (GTC/IOC/ALO), reduce-only, TP/SL on entry or on an open position, full or partial close, cancel, leverage, and cross/isolated. Each leg shows the exchange's actual status, so a rejected order never shows as filled.
- **Checks before sending.** Lot and tick rounding, $10 minimum, leverage cap, max size from `activeAssetData`, TP/SL direction, inactive markets, and a lock against double submits.

API routes: `/api/markets` (discovery; serves the last result instantly and refreshes in the background), `/api/candles`, `/api/health`.

## Wallet / Ink

Ink mainnet: chain 57073, ETH, RPC `https://rpc-gel.inkonchain.com`, explorer `https://explorer.inkonchain.com` (testnet Ink Sepolia: 763373, `https://rpc-gel-sepolia.inkonchain.com`). The app offers to add or switch to it. Your EVM address is your Hyperliquid account.

## Funding the account

Connecting a wallet doesn't move any money. Ways to get USDC onto HyperCore:

- Arbitrum USDC through the Hyperliquid bridge (min 5 USDC)
- HyperEVM USDC through Circle's `CoreDepositWallet.deposit(amount, 0)`
- From Ink: bridge USDC from Ink to Arbitrum first, then the Arbitrum route

Hyperliquid takes no deposits from Ink directly; users trade on their own Hyperliquid account.

The setup dialog also handles moving spot USDC to perps, approving the trading key, and turning on HIP-3 dex abstraction.

## Intelligence (`/intelligence`)

Token checks powered by [Agent SI](https://agentsi.site) (built by PANTHER), recorded on Ink. Users never connect a wallet or sign anything for it.

- **Server proxy.** Agent SI refuses calls from other sites' pages, so the browser only talks to Perpink's own routes, which call Agent SI from the server: `/api/intel/detect`, `/api/intel/scan` (streams Agent SI's NDJSON steps straight through, 100 s timeout), `/api/intel/report`, `/api/intel/rank`, `/api/intel/live`. Code: `src/lib/server/agentsi.ts`.
- **Limits and caching.** Per-IP limits (6 scans a minute, 2 forced rescans; per server instance) and short in-memory caches for detect, report, rank and live. Scans are never cached by Perpink; Agent SI may return its own recent result, which the page labels "Agent SI cached result".
- **Chain detection.** 0x addresses go through Agent SI's detect first; if several chains match, the user picks one. Other formats (Solana and the rest) go straight to the scan, which detects the chain itself.
- **What's shown.** Agent SI's own SI Score, tier, confidence and deductions (no Perpink score), every finding with its evidence and source, a controls table (owner, proxy, mint, pause, blacklist, limits, taxes, authorities), holders, liquidity and Agent SI's scan history. Each value shows where it was read and when. Missing data is shown as missing, never as a pass.
- **History.** Scans are saved in the browser (`elyperp:intel:history:v1`, 40 entries; browser storage keys keep the old `elyperp:` prefix so saved trading keys and history survive the rename). Opening a token again compares it with the previous real scan: score, liquidity, owner, controls, top-10 holders and findings.
- **Links.** `/intelligence?address=…&chain=…` opens the latest saved Agent SI report (labelled "Saved report"); "Open full Agent SI report" goes to `agentsi.site/scan/<chain>/<address>`.
- **On-chain record.** Each finished scan is recorded on the `PerpinkIntelRegistry` contract on Ink (report hash, tier, scan time) by the server's publisher key, after the response is sent. The report page shows the record and whether it matches. Off until `NEXT_PUBLIC_INTEL_REGISTRY` and `PERPINK_PUBLISHER_KEY` are set; deploy and verify steps are in [`contracts/README.md`](contracts/README.md).

## Testing

- `npm test`: discovery against stubbed API responses, rounding, liquidation math, order validation, status mapping, and agent signature recovery.
- `npm run live-check mainnet|testnet`: discovery, asset ids, candles vs mark, book, websocket streams, and checks that a bad signature is rejected.
- Intelligence and registry: `tests/intel.test.ts`, `tests/registry.test.ts`; `tests/registry.it.test.ts` runs against a local chain (see the file). Contract tests: `cd contracts && npm test`.
- `TESTNET_PRIVATE_KEY=0x... npx tsx scripts/testnet-trade.ts --with-fill`: resting order, cancel, a too-small order getting rejected, then opening and closing a position. Testnet funds: https://app.hyperliquid-testnet.xyz/drip

## Deploy (Vercel)

The repo is connected to the Vercel project, so pushing to `main` deploys production. Set the env vars in the Vercel project. The install command is `npm install` (`.npmrc` already sets `legacy-peer-deps`). Check `/api/health` after deploying.

## Known gaps

- Lightweight Charts only allows horizontal-line drawings; full drawing tools need TradingView's licensed Advanced Charts.
- Pre-trade liquidation price is an estimate. Open positions use Hyperliquid's number.
- The stock-market session indicator ignores exchange holidays.
- HIP-3 dexes with non-USDC collateral (USDH, USDE, etc.) need that token in the account.
- The rate limiters on the API routes (including Intelligence) are in-memory, so they're per instance. Use Redis/Upstash if you need a global limit.

## History

Nov 8: Hyperliquid + Elysium testnet. Nov 11-29: moved to Robinhood Chain (Orderly, then Lighter). Nov 30: back to Hyperliquid, now on Elysium mainnet, keeping the landing, legal and Intelligence work. Dec 26: renamed Perpink and moved from Elysium to Ink mainnet, with new contracts and new wallets.
