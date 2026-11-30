import { expect } from "chai";
import hre from "hardhat";
import { time } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { getAddress, parseEther } from "viem";

const DAY = 86400n;

async function setup() {
  const [owner, alice, bob, carol] = await hre.viem.getWalletClients();
  const token = await hre.viem.deployContract("TestToken");
  const lock = await hre.viem.deployContract("ElyperpTokenLock");
  const rewards = await hre.viem.deployContract("ElyperpRewards", [owner.account.address]);
  const lockAs = (w: typeof owner) => hre.viem.getContractAt("ElyperpTokenLock", lock.address, { client: { wallet: w } });
  const rewardsAs = (w: typeof owner) => hre.viem.getContractAt("ElyperpRewards", rewards.address, { client: { wallet: w } });
  const now = BigInt(await time.latest());
  return { owner, alice, bob, carol, token, lock, rewards, lockAs, rewardsAs, now };
}

describe("ElyperpTokenLock", () => {
  it("locks, releases nothing before the cliff, vests linearly, then fully", async () => {
    const { alice, token, lock, lockAs, rewardsAs, now } = await setup();
    const amt = parseEther("1000");
    await token.write.approve([lock.address, amt]);
    await lock.write.createLock([token.address, alice.account.address, amt, now, 30n * DAY, 120n * DAY, "EPERP team"]);
    const id = 0n;
    expect((await lock.read.getLock([id])).amount).to.equal(amt);
    expect(await token.read.balanceOf([lock.address])).to.equal(amt);

    const asAlice = await lockAs(alice);
    await time.increaseTo(now + 29n * DAY);
    expect(await lock.read.releasable([id])).to.equal(0n);
    await expect(asAlice.write.claim([id])).to.be.rejectedWith("NothingToClaim");

    await time.increaseTo(now + 60n * DAY);
    const half = await lock.read.vestedAmount([id]);
    expect(half >= parseEther("499.9") && half <= parseEther("500.1")).to.equal(true);
    await asAlice.write.claim([id]);
    const got = await token.read.balanceOf([alice.account.address]);
    expect(got >= half).to.equal(true);

    await time.increaseTo(now + 200n * DAY);
    await asAlice.write.claim([id]);
    expect(await token.read.balanceOf([alice.account.address])).to.equal(amt);
    expect(await token.read.balanceOf([lock.address])).to.equal(0n);
    await expect(asAlice.write.claim([id])).to.be.rejectedWith("NothingToClaim");
  });

  it("only the beneficiary can claim; no one can withdraw early; beneficiary can move the lock", async () => {
    const { owner, alice, bob, token, lock, lockAs, rewardsAs, now } = await setup();
    await token.write.approve([lock.address, parseEther("10")]);
    await lock.write.createLock([token.address, alice.account.address, parseEther("10"), now, 0n, 10n * DAY, ""]);
    await time.increaseTo(now + 5n * DAY);
    await expect(lock.write.claim([0n])).to.be.rejectedWith("NotBeneficiary"); // creator (owner) can't
    const asBob = await lockAs(bob);
    await expect(asBob.write.claim([0n])).to.be.rejectedWith("NotBeneficiary");
    await expect(asBob.write.transferBeneficiary([0n, bob.account.address])).to.be.rejectedWith("NotBeneficiary");
    const asAlice = await lockAs(alice);
    await asAlice.write.transferBeneficiary([0n, bob.account.address]);
    expect((await lock.read.getLock([0n])).beneficiary).to.equal(getAddress(bob.account.address));
    await asBob.write.claim([0n]);
    expect((await token.read.balanceOf([bob.account.address])) > 0n).to.equal(true);
    expect(await lock.read.locksOf([bob.account.address])).to.deep.equal([0n]);
    expect(owner).to.exist;
  });

  it("pure time lock: cliff == duration releases all at once", async () => {
    const { alice, token, lock, lockAs, rewardsAs, now } = await setup();
    await token.write.approve([lock.address, parseEther("5")]);
    await lock.write.createLock([token.address, alice.account.address, parseEther("5"), now, 90n * DAY, 90n * DAY, "time lock"]);
    await time.increaseTo(now + 89n * DAY);
    expect(await lock.read.releasable([0n])).to.equal(0n);
    await time.increaseTo(now + 90n * DAY);
    expect(await lock.read.releasable([0n])).to.equal(parseEther("5"));
    await (await lockAs(alice)).write.claim([0n]);
  });

  it("rejects bad input and records fee-on-transfer amounts as received", async () => {
    const { alice, token, lock, now } = await setup();
    const a = alice.account.address;
    await token.write.approve([lock.address, parseEther("100")]);
    await expect(lock.write.createLock([token.address, a, 0n, now, 0n, DAY, ""])).to.be.rejectedWith("ZeroAmount");
    await expect(lock.write.createLock([token.address, a, 1n, now, 2n * DAY, DAY, ""])).to.be.rejectedWith("BadSchedule");
    await expect(lock.write.createLock([token.address, a, 1n, now, 0n, 0n, ""])).to.be.rejectedWith("BadSchedule");
    await expect(lock.write.createLock([token.address, a, 1n, now, 0n, 21n * 365n * DAY, ""])).to.be.rejectedWith("BadSchedule");
    await expect(lock.write.createLock([token.address, a, 1n, now, 0n, DAY, "x".repeat(65)])).to.be.rejectedWith("LabelTooLong");
    await expect(lock.write.createLock([token.address, "0x0000000000000000000000000000000000000000", 1n, now, 0n, DAY, ""])).to.be.rejectedWith("ZeroAddress");
    await expect(lock.read.getLock([0n])).to.be.rejectedWith("UnknownLock");

    const fee = await hre.viem.deployContract("FeeToken");
    await fee.write.approve([lock.address, parseEther("100")]);
    await lock.write.createLock([fee.address, a, parseEther("100"), now, 0n, DAY, "fee"]);
    expect((await lock.read.getLock([0n])).amount).to.equal(parseEther("99"));
    expect(await lock.read.locksForToken([fee.address])).to.deep.equal([0n]);
  });
});

describe("ElyperpRewards", () => {
  async function round(entries: [string, bigint][]) {
    const values = entries.map(([acc, amt], i) => [BigInt(i), acc, amt] as [bigint, string, bigint]);
    const tree = StandardMerkleTree.of(values, ["uint256", "address", "uint256"]);
    const total = entries.reduce((s, [, a]) => s + a, 0n);
    const proof = (i: number) => tree.getProof(i) as `0x${string}`[];
    return { tree, total, proof, root: tree.root as `0x${string}` };
  }

  it("pays each listed account once, to that account, even when someone else submits", async () => {
    const { owner, alice, bob, carol, token, rewards, lockAs, rewardsAs, now } = await setup();
    const r = await round([[alice.account.address, parseEther("10")], [bob.account.address, parseEther("25")]]);
    await token.write.approve([rewards.address, r.total]);
    await rewards.write.createRound([token.address, r.root, r.total, now + 30n * DAY, "https://www.elyperp.xyz/rewards/1.json"]);
    const asCarol = await rewardsAs(carol);
    // carol submits alice's claim: tokens still go to alice
    await asCarol.write.claim([0n, 0n, alice.account.address, parseEther("10"), r.proof(0)]);
    expect(await token.read.balanceOf([alice.account.address])).to.equal(parseEther("10"));
    expect(await token.read.balanceOf([carol.account.address])).to.equal(0n);
    await expect(asCarol.write.claim([0n, 0n, alice.account.address, parseEther("10"), r.proof(0)])).to.be.rejectedWith("AlreadyClaimed");
    // wrong amount or wrong account fails
    await expect(asCarol.write.claim([0n, 1n, bob.account.address, parseEther("26"), r.proof(1)])).to.be.rejectedWith("InvalidProof");
    await expect(asCarol.write.claim([0n, 1n, carol.account.address, parseEther("25"), r.proof(1)])).to.be.rejectedWith("InvalidProof");
    await (await rewardsAs(bob)).write.claim([0n, 1n, bob.account.address, parseEther("25"), r.proof(1)]);
    expect((await rewards.read.getRound([0n])).claimed).to.equal(r.total);
    expect(await rewards.read.isClaimed([0n, 1n])).to.equal(true);
    expect(owner).to.exist;
  });

  it("owner can't take funds before the deadline; can reclaim the rest after; claims stop", async () => {
    const { owner, alice, bob, token, rewards, lockAs, rewardsAs, now } = await setup();
    const r = await round([[alice.account.address, parseEther("10")], [bob.account.address, parseEther("5")]]);
    await token.write.approve([rewards.address, r.total]);
    await rewards.write.createRound([token.address, r.root, r.total, now + 2n * DAY, ""]);
    await expect(rewards.write.reclaim([0n, owner.account.address])).to.be.rejectedWith("RoundStillOpen");
    await (await rewardsAs(alice)).write.claim([0n, 0n, alice.account.address, parseEther("10"), r.proof(0)]);
    await time.increaseTo(now + 3n * DAY);
    await expect((await rewardsAs(bob)).write.claim([0n, 1n, bob.account.address, parseEther("5"), r.proof(1)])).to.be.rejectedWith("RoundClosed");
    const before = await token.read.balanceOf([owner.account.address]);
    await rewards.write.reclaim([0n, owner.account.address]);
    expect((await token.read.balanceOf([owner.account.address])) - before).to.equal(parseEther("5"));
    await expect(rewards.write.reclaim([0n, owner.account.address])).to.be.rejectedWith("AlreadyReclaimed");
  });

  it("only the owner opens rounds; validates input; rounds are separate", async () => {
    const { alice, token, rewards, lockAs, rewardsAs, now } = await setup();
    const r = await round([[alice.account.address, parseEther("1")]]);
    await token.write.approve([rewards.address, parseEther("10")]);
    const asAlice = await rewardsAs(alice);
    await expect(asAlice.write.createRound([token.address, r.root, r.total, now + 7n * DAY, ""])).to.be.rejectedWith("OwnableUnauthorizedAccount");
    await expect(rewards.write.createRound([token.address, `0x${"0".repeat(64)}`, r.total, now + 7n * DAY, ""])).to.be.rejectedWith("EmptyRoot");
    await expect(rewards.write.createRound([token.address, r.root, r.total, now + 3600n, ""])).to.be.rejectedWith("BadDeadline");
    await rewards.write.createRound([token.address, r.root, r.total, now + 7n * DAY, ""]);
    await rewards.write.createRound([token.address, r.root, r.total, now + 7n * DAY, ""]);
    await asAlice.write.claim([0n, 0n, alice.account.address, r.total, r.proof(0)]);
    await asAlice.write.claim([1n, 0n, alice.account.address, r.total, r.proof(0)]); // round 1 is independent
    expect(await token.read.balanceOf([alice.account.address])).to.equal(parseEther("2"));
    await expect(rewards.read.getRound([2n])).to.be.rejectedWith("UnknownRound");
  });

  it("refuses fee-on-transfer tokens that would leave a round underfunded", async () => {
    const { alice, rewards, now } = await setup();
    const fee = await hre.viem.deployContract("FeeToken");
    const r = await round([[alice.account.address, parseEther("1")]]);
    await fee.write.approve([rewards.address, r.total]);
    await expect(rewards.write.createRound([fee.address, r.root, r.total, now + 7n * DAY, ""])).to.be.rejectedWith("ReceivedLessThanTotal");
  });

  it("transfers ownership in two steps", async () => {
    const { alice, rewards, rewardsAs } = await setup();
    await rewards.write.transferOwnership([alice.account.address]);
    await (await rewardsAs(alice)).write.acceptOwnership();
    expect(await rewards.read.owner()).to.equal(getAddress(alice.account.address));
  });
});
