/**
 * Deploy ElyperpTokenLock and ElyperpRewards to Elysium and verify both.
 *
 *   npm run deploy:launch-kit
 *
 * Needs in .env: DEPLOYER_PRIVATE_KEY (pays gas in HYPE) and OWNER_ADDRESS
 * (owns ElyperpRewards: opens reward rounds and reclaims leftovers after deadlines).
 * ElyperpTokenLock has no owner at all.
 */
import hre from "hardhat";
import { formatEther, getAddress, isAddress } from "viem";

const EXPLORER = "https://elysium.kinetiq.xyz/explorer/address";

async function verify(address: string) {
  try {
    await hre.run("verify:blockscout", { address });
    return "verified";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return /already verified/i.test(msg) ? "already verified" : `not verified yet (${msg.split("\n")[0]})`;
  }
}

async function main() {
  if (hre.network.name !== "elysium") throw new Error("Run with --network elysium (npm run deploy:launch-kit does this).");
  const ownerRaw = process.env.OWNER_ADDRESS?.trim();
  if (!ownerRaw || !isAddress(ownerRaw)) throw new Error("OWNER_ADDRESS must be set to a 0x address in contracts/.env");
  const owner = getAddress(ownerRaw);
  const [deployer] = await hre.viem.getWalletClients();
  if (!deployer) throw new Error("DEPLOYER_PRIVATE_KEY is missing from contracts/.env");
  const pc = await hre.viem.getPublicClient();
  const chainId = await pc.getChainId();
  if (chainId !== 99901) throw new Error(`Connected to chain ${chainId}, expected Elysium mainnet (99901).`);
  const bal = await pc.getBalance({ address: deployer.account.address });
  console.log(`Deployer   ${deployer.account.address}  (${formatEther(bal)} HYPE)`);
  console.log(`Owner      ${owner}  (ElyperpRewards only; ElyperpTokenLock has no owner)`);
  if (bal === 0n) throw new Error("The deployer has no HYPE on Elysium for gas.");

  const lock = await hre.viem.deployContract("ElyperpTokenLock", []);
  console.log(`\nElyperpTokenLock  ${lock.address}\n  ${EXPLORER}/${lock.address}`);
  const rewards = await hre.viem.deployContract("ElyperpRewards", [owner]);
  console.log(`ElyperpRewards    ${rewards.address}\n  ${EXPLORER}/${rewards.address}`);

  console.log("\nWaiting a few blocks before verifying…");
  await new Promise((r) => setTimeout(r, 20_000));
  console.log(`ElyperpTokenLock: ${await verify(lock.address)}`);
  console.log(`ElyperpRewards:   ${await verify(rewards.address)}`);
  console.log("\nIf one isn't verified, retry with:  npm run verify -- <address>   (add the owner address after ElyperpRewards' address)");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
