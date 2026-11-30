import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";
import { TopNav } from "@/components/nav/TopNav";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.elyperp.xyz";
const TITLE = "Elyperp | Perps on Hyperliquid for Elysium";
const DESCRIPTION = "Trade crypto, stock, index and gold perpetuals on Hyperliquid, built for the Elysium ecosystem.";

const CARD = {
  url: "/og/elyperp-card.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "Elyperp: perps for the Elysium ecosystem, on Hyperliquid's order book",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", url: "/", siteName: "Elyperp", title: TITLE, description: DESCRIPTION, images: [CARD] },
  // A plain static file: X caches card images by URL, so to change the picture save it under a new file name.
  twitter: { card: "summary_large_image", site: "@elyperp", creator: "@elyperp", title: TITLE, description: DESCRIPTION, images: [CARD] },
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
