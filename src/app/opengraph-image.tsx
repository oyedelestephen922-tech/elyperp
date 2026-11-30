import { ImageResponse } from "next/og";

// Link preview image for X, Telegram, Discord and others (1200×630).
export const alt = "Elyperp: perps for the Elysium ecosystem, on Hyperliquid's order book";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const GREEN = "#18d98b";
const MINT = "#97fce4";

function Mark({ px }: { px: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 24 24">
      <rect x="1.2" y="1.2" width="21.6" height="21.6" rx="5.4" fill="#0f1412" stroke={GREEN} strokeOpacity="0.65" strokeWidth="0.7" />
      <path d="M6.8 7h10M6.8 12h7M6.8 17h10" stroke={GREEN} strokeWidth="2.3" strokeLinecap="round" />
      <path d="M16.4 10.1 19 12l-2.6 1.9" stroke={MINT} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#050706", color: "#f2f7f4", fontFamily: "sans-serif" }}>
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", top: 0, left: 0 }}>
          <path d="M-40 500 C 220 440 430 560 680 500 S 1080 440 1240 490" fill="none" stroke={GREEN} strokeOpacity="0.16" strokeWidth="2" />
          <path d="M-40 528 C 220 468 430 588 680 528 S 1080 468 1240 518" fill="none" stroke={GREEN} strokeOpacity="0.11" strokeWidth="2" />
          <path d="M-40 556 C 220 496 430 616 680 556 S 1080 496 1240 546" fill="none" stroke={GREEN} strokeOpacity="0.07" strokeWidth="2" />
          <path d="M-40 90 C 260 50 520 130 780 90 S 1100 50 1240 80" fill="none" stroke={MINT} strokeOpacity="0.07" strokeWidth="2" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 90px", gap: 26, width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <Mark px={76} />
            <div style={{ display: "flex", fontSize: 58, fontWeight: 700, letterSpacing: -1.5 }}>
              <span>Ely</span>
              <span style={{ color: GREEN }}>perp</span>
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 66, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, maxWidth: 1000 }}>Perps for the Elysium ecosystem.</div>
          <div style={{ display: "flex", fontSize: 30, color: "#a9b7b0", lineHeight: 1.4, maxWidth: 980 }}>
            Trade crypto, stocks, indices and gold on Hyperliquid&apos;s order book. Any hour, from your own wallet.
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 6 }}>
            <div style={{ display: "flex", border: `1px solid rgba(24,217,139,0.45)`, background: "rgba(24,217,139,0.10)", color: GREEN, borderRadius: 999, padding: "10px 20px", fontSize: 22 }}>Built for Elysium</div>
            <div style={{ display: "flex", border: `1px solid rgba(151,252,228,0.40)`, background: "rgba(151,252,228,0.07)", color: MINT, borderRadius: 999, padding: "10px 20px", fontSize: 22 }}>Trades on Hyperliquid</div>
            <div style={{ display: "flex", color: "#7d8c85", fontSize: 22, marginLeft: 10 }}>elyperp.xyz</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
