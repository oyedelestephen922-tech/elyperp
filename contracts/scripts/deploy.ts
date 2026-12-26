/**
 * Deploy all three Perpink contracts to Ink and verify them on the Ink explorer (Blockscout):
 *   PerpinkIntelRegistry  records Intelligence scans (owner + one publisher)
 *   PerpinkTokenLock      locks tokens with a cliff and linear vesting (no owner)
 *   PerpinkRewards        Merkle reward rounds (owner opens rounds, reclaims after deadlines)
 *
 *   cd contracts
 *   npm install
 *   copy .env.example .env      (Windows; use cp on Mac/Linux), then fill it in
 *   npm run deploy              Ink mainnet
 *   npm run deploy:sepolia      Ink Sepolia testnet (optional practice run)
 *
 * Needs in .env:
 *   DEPLOYER_PRIVATE_KEY  new key that pays the deploy gas (a little ETH on Ink)
 *   OWNER_ADDRESS         new wallet that will control the registry and rewards
 *   PUBLISHER_ADDRESS     new wallet the Perpink server records scans with
 *
 * Writes the addresses to deployments/<network>.json (addresses only, safe to share).
 */
import fs from "fs";
import path from "path";
import hre from "hardhat";
import { formatEther, getAddress, isAddress, parseEther } from "viem";
import { sourcifyVerify } from "./sourcify";

const NETWORKS: Record<string, { chainId: number; name: string; explorer: string }> = {
  ink: { chainId: 57073, name: "Ink mainnet", explorer: "https://explorer.inkonchain.com" },
  inkSepolia: { chainId: 763373, name: "Ink Sepolia", explorer: "https://explorer-sepolia.inkonchain.com" },
};

function need(name: string): `0x${string}` {
  const v = process.env[name]?.trim();
  if (!v || !isAddress(v)) throw new Error(`${name} must be set to a 0x address in contracts/.env`);
  return getAddress(v);
}

/** Verify on the Ink explorer (Blockscout); if its API refuses, fall back to Sourcify, which Ink supports. */
async function verify(chainId: number, address: string, contract: string): Promise<string> {
  let blockscoutErr = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      // "verify:verify" skips Blockscout, so call the Blockscout step directly. It throws if verification fails.
      await hre.run("verify:blockscout", { address, contract });
      return "verified";
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/already verified/i.test(msg)) return "verified";
      blockscoutErr = msg.split("\n")[0];
      if (attempt === 1) await new Promise((r) => setTimeout(r, 15_000));
    }
  }
  const viaSourcify = await sourcifyVerify(hre, chainId, address, contract);
  if (viaSourcify === "verified") return "verified (via Sourcify)";
  return `NOT verified (explorer: ${blockscoutErr.slice(0, 120)}; ${viaSourcify})`;
}

async function main() {
  const net = NETWORKS[hre.network.name];
  if (!net) throw new Error("Run with --network ink or --network inkSepolia (npm run deploy does this).");
  const owner = need("OWNER_ADDRESS");
  const publisher = need("PUBLISHER_ADDRESS");
  const [deployer] = await hre.viem.getWalletClients();
  if (!deployer) throw new Error("DEPLOYER_PRIVATE_KEY is missing from contracts/.env");
  const pc = await hre.viem.getPublicClient();
  const chainId = await pc.getChainId();
  if (chainId !== net.chainId) throw new Error(`Connected to chain ${chainId}, expected ${net.name} (${net.chainId}).`);
  if (owner === publisher) throw new Error("OWNER_ADDRESS and PUBLISHER_ADDRESS must be different wallets.");

  const bal = await pc.getBalance({ address: deployer.account.address });
  console.log(`Network    ${net.name} (chain ${chainId})`);
  console.log(`Deployer   ${deployer.account.address}  (${formatEther(bal)} ETH)`);
  console.log(`Owner      ${owner}`);
  console.log(`Publisher  ${publisher}`);
  if (bal < parseEther("0.0002")) throw new Error(`The deployer needs a little ETH on ${net.name} for gas (has ${formatEther(bal)} ETH; about 0.0005 ETH is plenty).`);

  console.log("\nDeploying…");
  const registry = await hre.viem.deployContract("PerpinkIntelRegistry", [owner, publisher]);
  console.log(`PerpinkIntelRegistry  ${registry.address}`);
  const lock = await hre.viem.deployContract("PerpinkTokenLock", []);
  console.log(`PerpinkTokenLock      ${lock.address}`);
  const rewards = await hre.viem.deployContract("PerpinkRewards", [owner]);
  console.log(`PerpinkRewards        ${rewards.address}`);

  // Sanity checks straight from the chain. Public RPCs can lag a few seconds behind a fresh
  // deploy (a read can hit a node that hasn't seen the block yet), so retry before judging.
  let checked = false;
  for (let attempt = 1; attempt <= 10 && !checked; attempt++) {
    try {
      const regOwner = getAddress(await registry.read.owner());
      const isPub = await registry.read.isPublisher([publisher]);
      const rewOwner = getAddress(await rewards.read.owner());
      if (regOwner !== owner || !isPub || rewOwner !== owner) throw new Error("On-chain owner/publisher check failed. Do not use these contracts; tell Claude.");
      checked = true;
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("On-chain owner/publisher check failed")) throw e;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  console.log(checked ? "Owner and publisher checked on-chain." : "Couldn't read the new contracts back yet (RPC lag). Continuing; Claude can check them on-chain.");

  const out = {
    network: hre.network.name,
    chainId,
    deployedAt: new Date().toISOString(),
    deployer: deployer.account.address,
    owner,
    publisher,
    PerpinkIntelRegistry: registry.address,
    PerpinkTokenLock: lock.address,
    PerpinkRewards: rewards.address,
  };
  fs.mkdirSync("deployments", { recursive: true });
  const file = path.join("deployments", `${hre.network.name}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`Saved ${file}`);

  console.log("\nWaiting for the explorer to index the contracts before verifying…");
  await new Promise((r) => setTimeout(r, 25_000));
  const results = {
    PerpinkIntelRegistry: await verify(chainId, registry.address, "contracts/PerpinkIntelRegistry.sol:PerpinkIntelRegistry"),
    PerpinkTokenLock: await verify(chainId, lock.address, "contracts/PerpinkTokenLock.sol:PerpinkTokenLock"),
    PerpinkRewards: await verify(chainId, rewards.address, "contracts/PerpinkRewards.sol:PerpinkRewards"),
  };

  console.log("\n================ RESULT ================");
  for (const [name, status] of Object.entries(results)) {
    const addr = out[name as keyof typeof results];
    console.log(`${name.padEnd(21)} ${addr}  ${status}`);
    console.log(`  ${net.explorer}/address/${addr}?tab=contract`);
  }
  console.log("=========================================");
  if (Object.values(results).some((s) => !s.startsWith("verified"))) {
    console.log("\nIf one isn't verified, run:  npm run verify -- <ContractName> <address>   (or send Claude the addresses: it can verify them itself)");
  }
  console.log("\nNext: send Claude the RESULT block above (addresses only, never a private key).");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
