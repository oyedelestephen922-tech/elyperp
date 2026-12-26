import { defineChain, type Chain } from "viem";

// Hyperliquid (HyperCore) executes every order. Mainnet by default.
export type HlNetwork = "mainnet" | "testnet";

export const HL_NETWORK: HlNetwork = process.env.NEXT_PUBLIC_HL_NETWORK === "testnet" ? "testnet" : "mainnet";

export const IS_TESTNET = HL_NETWORK === "testnet";

export const HL_API_URL = IS_TESTNET ? "https://api.hyperliquid-testnet.xyz" : "https://api.hyperliquid.xyz";

export const HL_WS_URL = IS_TESTNET ? "wss://api.hyperliquid-testnet.xyz/ws" : "wss://api.hyperliquid.xyz/ws";

export const HL_APP_URL = IS_TESTNET ? "https://app.hyperliquid-testnet.xyz" : "https://app.hyperliquid.xyz";

// Ink: Kraken's OP Stack L2, gas paid in ETH. Mainnet 57073, testnet Ink Sepolia 763373
// (checked against Ink's network details and viem's built-in definitions, Dec 2026).
// Perpink connects wallets on Ink; orders still execute on Hyperliquid, where the same address is the account.
const INK_DEFAULTS = IS_TESTNET
  ? { id: 763373, name: "Ink Sepolia", rpc: "https://rpc-gel-sepolia.inkonchain.com", explorer: "https://explorer-sepolia.inkonchain.com" }
  : { id: 57073, name: "Ink", rpc: "https://rpc-gel.inkonchain.com", explorer: "https://explorer.inkonchain.com" };

const inkId = Number(process.env.NEXT_PUBLIC_INK_CHAIN_ID || INK_DEFAULTS.id);
const inkRpc = process.env.NEXT_PUBLIC_INK_RPC_URL || INK_DEFAULTS.rpc;
const inkExplorer = process.env.NEXT_PUBLIC_INK_EXPLORER_URL || INK_DEFAULTS.explorer;

export const ink: Chain = defineChain({
  id: inkId,
  name: process.env.NEXT_PUBLIC_INK_CHAIN_NAME || INK_DEFAULTS.name,
  testnet: inkId === 763373,
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [inkRpc] } },
  blockExplorers: { default: { name: "Ink Explorer", url: inkExplorer } },
  contracts: {
    multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" },
  },
});

/** The brand name, in one place. */
export const BRAND = "Perpink";

export const WALLETCONNECT_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "";

export const DEFAULT_SLIPPAGE = 0.01;

export const STALE_AFTER_MS = 30_000;

// Social links in the site footer. Telegram shows only when set.
const url = (v: string | undefined) => (v && /^https:\/\//.test(v.trim()) ? v.trim() : "");
export const SOCIAL = {
  x: url(process.env.NEXT_PUBLIC_X_URL) || "https://x.com/elyperp",
  telegram: url(process.env.NEXT_PUBLIC_TELEGRAM_URL),
};

export const LEGAL_UPDATED = "December 26, 2026";

export const LINKS = {
  hyperliquidApp: HL_APP_URL,
  hyperliquidDeposit: `${HL_APP_URL}/portfolio`,
  hyperliquidDocs: "https://hyperliquid.gitbook.io/hyperliquid-docs",
  hyperliquidDocsBridge: "https://hyperliquid.gitbook.io/hyperliquid-docs/onboarding/how-to-start-trading",
  testnetFaucet: "https://app.hyperliquid-testnet.xyz/drip",
  inkDocs: "https://docs.inkonchain.com",
  inkBridge: "https://inkonchain.com/bridge",
  inkExplorer: inkExplorer,
  circleHyperEvmToCore: "https://developers.circle.com/cctp/transfer-usdc-from-hyperevm-to-hypercore",
};

/**
 * The project token shown on the home page. Empty until a Perpink token exists on Ink:
 * set NEXT_PUBLIC_TOKEN_ADDRESS (and optionally NEXT_PUBLIC_TOKEN_SYMBOL / NEXT_PUBLIC_TOKEN_BUY_URL) to show it.
 */
const tokenAddr = process.env.NEXT_PUBLIC_TOKEN_ADDRESS?.trim() || "";
export const TOKEN = /^0x[0-9a-fA-F]{40}$/.test(tokenAddr)
  ? {
      symbol: process.env.NEXT_PUBLIC_TOKEN_SYMBOL?.trim() || "PERPINK",
      address: tokenAddr,
      chain: `${INK_DEFAULTS.name}${IS_TESTNET ? "" : " mainnet"}`,
      buyUrl: url(process.env.NEXT_PUBLIC_TOKEN_BUY_URL),
    }
  : null;
