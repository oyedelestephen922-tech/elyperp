import { defineChain, type Chain } from "viem";

// Hyperliquid (HyperCore) executes every order. Mainnet by default.
export type HlNetwork = "mainnet" | "testnet";

export const HL_NETWORK: HlNetwork = process.env.NEXT_PUBLIC_HL_NETWORK === "testnet" ? "testnet" : "mainnet";

export const IS_TESTNET = HL_NETWORK === "testnet";

export const HL_API_URL = IS_TESTNET ? "https://api.hyperliquid-testnet.xyz" : "https://api.hyperliquid.xyz";

export const HL_WS_URL = IS_TESTNET ? "wss://api.hyperliquid-testnet.xyz/ws" : "wss://api.hyperliquid.xyz/ws";

export const HL_APP_URL = IS_TESTNET ? "https://app.hyperliquid-testnet.xyz" : "https://app.hyperliquid.xyz";

// Kinetiq's Elysium: Arbitrum Orbit L2 that settles to HyperEVM, gas in HYPE.
// Mainnet 99901, testnet 99801 (checked against Kinetiq's docs and the live RPC, Nov 2026).
// viem's built-in `elysiumTestnet` is a different chain (Vulcan Forged, id 1338): don't use it.
const ELYSIUM_DEFAULTS = IS_TESTNET
  ? { id: 99801, name: "Elysium Testnet", rpc: "https://testnet-rpc.elysium.kinetiq.xyz", explorer: "https://elysium.kinetiq.xyz/testnet-explorer" }
  : { id: 99901, name: "Elysium", rpc: "https://rpc.elysium.kinetiq.xyz", explorer: "https://elysium.kinetiq.xyz/explorer" };

const elysiumId = Number(process.env.NEXT_PUBLIC_ELYSIUM_CHAIN_ID || ELYSIUM_DEFAULTS.id);
const elysiumRpc = process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || ELYSIUM_DEFAULTS.rpc;
const elysiumExplorer = process.env.NEXT_PUBLIC_ELYSIUM_EXPLORER_URL || ELYSIUM_DEFAULTS.explorer;

export const elysium: Chain = defineChain({
  id: elysiumId,
  name: process.env.NEXT_PUBLIC_ELYSIUM_CHAIN_NAME || ELYSIUM_DEFAULTS.name,
  testnet: elysiumId === 99801,
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: [elysiumRpc] } },
  blockExplorers: { default: { name: "Elysium Explorer", url: elysiumExplorer } },
  contracts: {
    multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" },
  },
});

export const WALLETCONNECT_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "";

export const DEFAULT_SLIPPAGE = 0.01;

export const STALE_AFTER_MS = 30_000;

// Social links in the site footer. Telegram shows only when set.
const url = (v: string | undefined) => (v && /^https:\/\//.test(v.trim()) ? v.trim() : "");
export const SOCIAL = {
  x: url(process.env.NEXT_PUBLIC_X_URL) || "https://x.com/elyperp",
  telegram: url(process.env.NEXT_PUBLIC_TELEGRAM_URL),
};

export const LEGAL_UPDATED = "November 30, 2026";

export const LINKS = {
  hyperliquidApp: HL_APP_URL,
  hyperliquidDeposit: `${HL_APP_URL}/portfolio`,
  hyperliquidDocs: "https://hyperliquid.gitbook.io/hyperliquid-docs",
  hyperliquidDocsBridge: "https://hyperliquid.gitbook.io/hyperliquid-docs/onboarding/how-to-start-trading",
  testnetFaucet: "https://app.hyperliquid-testnet.xyz/drip",
  elysiumDocs: "https://elysium.kinetiq.xyz/docs",
  elysiumBridge: "https://elysium.kinetiq.xyz/bridge",
  elysiumExplorer: elysiumExplorer,
  circleHyperEvmToCore: "https://developers.circle.com/cctp/transfer-usdc-from-hyperevm-to-hypercore",
};

/** $EPERP, the Elyperp token on Elysium mainnet (launched on Montra, Dec 1, 2026). */
export const EPERP = {
  symbol: "EPERP",
  name: "ElyPerp",
  address: "0x82abaf47caddf5a7842dce143855a2547761e7c2",
  chain: "Elysium mainnet",
  montra: "https://montramarkets.xyz/",
};
