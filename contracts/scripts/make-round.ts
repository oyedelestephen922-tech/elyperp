/**
 * Build an PerpinkRewards round from a CSV of "address,amount" lines (amount in whole tokens,
 * decimals allowed). Writes rounds/<name>.json with the Merkle root, the total in base units and
 * every entry's proof, ready to publish (e.g. on the Perpink site) and to use in createRound.
 *
 *   npm run make-round -- rewards.csv round-1 [decimals=18]
 */
import fs from "fs";
import path from "path";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { getAddress, isAddress, parseUnits } from "viem";

const [csvPath, name, decArg] = process.argv.slice(2);
if (!csvPath || !name) {
  console.error("usage: npm run make-round -- <file.csv> <round-name> [decimals=18]");
  process.exit(1);
}
const decimals = Number(decArg ?? 18);
const seen = new Set<string>();
const values: [string, string, string][] = [];
let total = 0n;
fs.readFileSync(csvPath, "utf8")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#") && !/^address\s*,/i.test(l))
  .forEach((line, i) => {
    const [addr, amt] = line.split(",").map((s) => s.trim());
    if (!addr || !isAddress(addr)) throw new Error(`line ${i + 1}: bad address "${addr}"`);
    const a = getAddress(addr);
    if (seen.has(a)) throw new Error(`line ${i + 1}: ${a} appears twice; merge the amounts`);
    seen.add(a);
    const units = parseUnits(amt ?? "", decimals);
    if (units <= 0n) throw new Error(`line ${i + 1}: amount must be > 0`);
    total += units;
    values.push([String(values.length), a, units.toString()]);
  });
if (!values.length) throw new Error("no entries");

const tree = StandardMerkleTree.of(values, ["uint256", "address", "uint256"]);
const out = {
  name,
  merkleRoot: tree.root,
  total: total.toString(),
  decimals,
  leafEncoding: ["uint256", "address", "uint256"],
  entries: values.map((v, i) => ({ index: Number(v[0]), account: v[1], amount: v[2], proof: tree.getProof(i) })),
};
fs.mkdirSync("rounds", { recursive: true });
const file = path.join("rounds", `${name}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`${values.length} entries, total ${total} base units (decimals ${decimals})`);
console.log(`merkleRoot ${tree.root}`);
console.log(`wrote ${file}`);
