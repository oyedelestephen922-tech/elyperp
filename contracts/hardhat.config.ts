import "dotenv/config";
import type { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox-viem";

// Keys come from contracts/.env on your own computer (never committed).
const deployerKey = process.env.DEPLOYER_PRIVATE_KEY?.trim();
const accounts = deployerKey ? [deployerKey.startsWith("0x") ? deployerKey : `0x${deployerKey}`] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "paris" },
  },
  networks: {
    // Kinetiq's Elysium mainnet (Arbitrum Orbit L2 on HyperEVM, gas in HYPE).
    elysium: {
      url: process.env.ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz",
      chainId: 99901,
      accounts,
    },
  },
  // Elysium's explorer is Blockscout, which needs no API key.
  blockscout: {
    enabled: true,
    customChains: [
      {
        network: "elysium",
        chainId: 99901,
        urls: {
          apiURL: "https://elysium.kinetiq.xyz/explorer/api",
          browserURL: "https://elysium.kinetiq.xyz/explorer",
        },
      },
    ],
  },
  etherscan: { enabled: false },
  sourcify: { enabled: false },
};

export default config;
