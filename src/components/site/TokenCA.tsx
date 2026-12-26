"use client";

import { useState } from "react";
import { BRAND, LINKS, TOKEN } from "@/lib/config";

/** The official token contract address, with copy and explorer links. Renders nothing until TOKEN is configured. */
export function TokenCA() {
  const [copied, setCopied] = useState(false);
  if (!TOKEN) return null;
  const t = TOKEN;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(t.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the address is still selectable */
    }
  };
  return (
    <section id="token" className="border-b border-line bg-[radial-gradient(70%_120%_at_50%_0%,rgba(24,217,139,0.10),transparent_70%)]">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-10 flex flex-col md:flex-row md:items-center gap-6">
        <div className="flex flex-col gap-1.5 md:w-72 shrink-0">
          <span className="self-start flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11px] text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" /> Live on {t.chain}
          </span>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
            <span className="text-accent">$</span>{t.symbol}
          </h2>
          <p className="text-sm text-muted">The official {BRAND} token. Only trust this address.</p>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <span className="text-[11px] tracking-[0.2em] text-faint">CONTRACT ADDRESS (CA)</span>
          <div className="flex flex-col sm:flex-row gap-2">
            <code className="num flex-1 min-w-0 rounded-md border border-accent/40 bg-panel px-4 py-3 text-sm md:text-[15px] text-fg [overflow-wrap:anywhere] select-all">
              {t.address}
            </code>
            <button
              type="button"
              onClick={copy}
              className="rounded-md bg-accent text-black px-5 py-3 text-sm font-semibold hover:bg-[#2ef09d] shrink-0"
            >
              {copied ? "Copied" : "Copy CA"}
            </button>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {t.buyUrl && <a href={t.buyUrl} target="_blank" rel="noreferrer" className="text-accent hover:underline">Buy ↗</a>}
            <a href={`${LINKS.inkExplorer}/token/${t.address}`} target="_blank" rel="noreferrer" className="text-muted hover:text-fg">View on Ink explorer ↗</a>
          </div>
        </div>
      </div>
    </section>
  );
}
