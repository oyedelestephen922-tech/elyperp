import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";
import { TopNav } from "@/components/nav/TopNav";
import { SOCIAL } from "@/lib/config";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.elyperp.xyz";
const TITLE = "Perpink | Perps on Hyperliquid for Ink";
const DESCRIPTION = "Trade crypto, stock, index and gold perpetuals on Hyperliquid, built for the Ink ecosystem.";
// The X handle follows the footer's X link (NEXT_PUBLIC_X_URL), e.g. https://x.com/perpink → @perpink.
const X_HANDLE = `@${SOCIAL.x.replace(/\/+$/, "").split("/").pop()}`;

const CARD = {
  url: "/og/perpink-card-v2.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "Perpink: perps for the Ink ecosystem, on Hyperliquid's order book",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", url: "/", siteName: "Perpink", title: TITLE, description: DESCRIPTION, images: [CARD] },
  // A plain static file: X caches card images by URL, so to change the picture save it under a new file name.
  twitter: { card: "summary_large_image", site: X_HANDLE, creator: X_HANDLE, title: TITLE, description: DESCRIPTION, images: [CARD] },
};

export const viewport: Viewport = { themeColor: "#050706", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="antialiased min-h-dvh flex flex-col">
        <Providers>
          <TopNav />
          <main className="flex-1 min-h-0 flex flex-col">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
