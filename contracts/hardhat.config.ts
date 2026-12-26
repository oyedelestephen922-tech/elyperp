import "dotenv/config";
import { task, type HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox-viem";

// Keys come from contracts/.env on your own computer (never committed).
const deployerKey = process.env.DEPLOYER_PRIVATE_KEY?.trim();
const accounts = deployerKey ? [deployerKey.startsWith("0x") ? deployerKey : `0x${deployerKey}`] : [];

// npm run verify -- <ContractName> <address>: verify one contract (explorer first, then Sourcify).
task("verify-perpink", "Verify a Perpink contract on the Ink explorer, falling back to Sourcify")
  .addPositionalParam("name", "PerpinkIntelRegistry, PerpinkTokenLock or PerpinkRewards")
  .addPositionalParam("address", "The contract's address on Ink")
  .setAction(async ({ name, address }: { name: string; address: string }, hre) => {
    const names = ["PerpinkIntelRegistry", "PerpinkTokenLock", "PerpinkRewards"];
    if (!names.includes(name)) throw new Error(`Name must be one of: ${names.join(", ")}`);
    const fqn = `contracts/${name}.sol:${name}`;
    await hre.run("compile");
    try {
      await hre.run("verify:blockscout", { address, contract: fqn });
      console.log(`${name} verified on the Ink explorer.`);
      return;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/already verified/i.test(msg)) return console.log(`${name} is already verified.`);
      console.log(`Explorer didn't accept it (${msg.split("\n")[0].slice(0, 120)}). Trying Sourcify…`);
    }
    const { sourcifyVerify } = await import("./scripts/sourcify");
    const chainId = Number(await hre.network.provider.send("eth_chainId"));
    console.log(`${name}: ${await sourcifyVerify(hre, chainId, address, fqn)}`);
  });

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "paris" },
  },
  networks: {
    // Ink mainnet: Kraken's OP Stack L2, gas paid in ETH.
    ink: {
      url: process.env.INK_RPC_URL || "https://rpc-gel.inkonchain.com",
      chainId: 57073,
      accounts,
    },
    // Ink Sepolia testnet, for a practice run with test ETH.
    inkSepolia: {
      url: process.env.INK_SEPOLIA_RPC_URL || "https://rpc-gel-sepolia.inkonchain.com",
      chainId: 763373,
      accounts,
    },
  },
  // Ink's explorer is Blockscout, which needs no API key.
  blockscout: {
    enabled: true,
    customChains: [
      {
        network: "ink",
        chainId: 57073,
        urls: { apiURL: "https://explorer.inkonchain.com/api", browserURL: "https://explorer.inkonchain.com" },
      },
      {
        network: "inkSepolia",
        chainId: 763373,
        urls: { apiURL: "https://explorer-sepolia.inkonchain.com/api", browserURL: "https://explorer-sepolia.inkonchain.com" },
      },
    ],
  },
  etherscan: { enabled: false },
  // Hardhat's own Sourcify step uses Sourcify's removed v1 API; scripts/sourcify.ts uses v2 instead.
  sourcify: { enabled: false },
};

export default config;
