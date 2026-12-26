/**
 * Verify a contract on Sourcify (API v2). Sourcify supports Ink (57073) and Ink Sepolia (763373)
 * and isn't behind the Ink explorer's bot check. The plugin bundled with Hardhat 2 still uses
 * Sourcify's removed v1 API, so this talks to v2 directly.
 */
import type { HardhatRuntimeEnvironment } from "hardhat/types";

const API = "https://sourcify.dev/server";

type Job = {
  isJobCompleted: boolean;
  contract?: { match: string | null };
  error?: { customCode?: string; message?: string };
};

export async function sourcifyStatus(chainId: number, address: string): Promise<string | null> {
  const r = await fetch(`${API}/v2/contract/${chainId}/${address}`);
  if (r.status !== 200) return null;
  const j = (await r.json()) as { match?: string | null };
  return j.match ?? null;
}

/** Returns "verified" or a short reason it isn't. Never throws. */
export async function sourcifyVerify(hre: HardhatRuntimeEnvironment, chainId: number, address: string, fqn: string): Promise<string> {
  try {
    if (await sourcifyStatus(chainId, address)) return "verified";
    const build = await hre.artifacts.getBuildInfo(fqn);
    if (!build) return `no build info for ${fqn}; run npm run compile`;
    const res = await fetch(`${API}/v2/verify/${chainId}/${address}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ stdJsonInput: build.input, compilerVersion: build.solcLongVersion, contractIdentifier: fqn }),
    });
    const sent = (await res.json().catch(() => ({}))) as { verificationId?: string; message?: string; customCode?: string };
    if (!sent.verificationId) {
      if (sent.customCode === "already_verified") return "verified";
      return `Sourcify refused the request (${res.status} ${sent.message ?? ""})`.trim();
    }
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const job = (await (await fetch(`${API}/v2/verify/${sent.verificationId}`)).json()) as Job;
      if (!job.isJobCompleted) continue;
      if (job.contract?.match) return "verified";
      if (job.error?.customCode === "already_verified") return "verified";
      return `Sourcify: ${job.error?.message ?? "no match"}`;
    }
    return "Sourcify is still working; check again in a minute";
  } catch (e) {
    return `Sourcify unreachable (${e instanceof Error ? e.message : String(e)})`;
  }
}
