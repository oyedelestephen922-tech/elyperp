/**
 * Fallback for manual verification on the Ink explorer (only if `npm run deploy` or
 * `npm run verify` couldn't verify a contract).
 *
 *   npm run verify:files -- <ContractName> <address>
 *   e.g. npm run verify:files -- PerpinkRewards 0x1234...
 *
 * Writes verify/<ContractName>.standard-input.json and prints what to enter on
 * https://explorer.inkonchain.com/address/<address>/contract-verification
 * (method: "Solidity (Standard JSON input)").
 */
import fs from "fs";
import path from "path";
import hre from "hardhat";
import { encodeAbiParameters, getAddress, isAddress } from "viem";

const NAMES = ["PerpinkIntelRegistry", "PerpinkTokenLock", "PerpinkRewards"] as const;

async function main() {
  const [name, address] = process.argv.slice(2);
  if (!NAMES.includes(name as (typeof NAMES)[number])) throw new Error(`First argument must be one of: ${NAMES.join(", ")}`);
  const owner = process.env.OWNER_ADDRESS;
  const publisher = process.env.PUBLISHER_ADDRESS;
  await hre.run("compile");
  const fqn = `contracts/${name}.sol:${name}`;
  const build = await hre.artifacts.getBuildInfo(fqn);
  if (!build) throw new Error("No build info; run npm run compile first.");
  fs.mkdirSync("verify", { recursive: true });
  const out = path.join("verify", `${name}.standard-input.json`);
  fs.writeFileSync(out, JSON.stringify(build.input, null, 2));
  console.log(`Wrote ${out}\n`);
  console.log(`Compiler:          v${build.solcLongVersion}`);
  console.log(`Contract name:     ${name}`);
  console.log("Optimization:      enabled, 200 runs; EVM version: paris");
  if (name === "PerpinkTokenLock") console.log("Constructor args:  none");
  else if (name === "PerpinkRewards" && owner && isAddress(owner)) {
    console.log(`Constructor args:  ${encodeAbiParameters([{ type: "address" }], [getAddress(owner)]).slice(2)}  (ABI-encoded, without 0x)`);
  } else if (name === "PerpinkIntelRegistry" && owner && publisher && isAddress(owner) && isAddress(publisher)) {
    const args = encodeAbiParameters([{ type: "address" }, { type: "address" }], [getAddress(owner), getAddress(publisher)]);
    console.log(`Constructor args:  ${args.slice(2)}  (ABI-encoded, without 0x)`);
  } else console.log("Constructor args:  set OWNER_ADDRESS (and PUBLISHER_ADDRESS) in .env to print them");
  if (address && isAddress(address)) console.log(`\nOpen: https://explorer.inkonchain.com/address/${getAddress(address)}/contract-verification`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
