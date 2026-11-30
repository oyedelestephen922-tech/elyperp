import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";
import { TopNav } from "@/components/nav/TopNav";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.elyperp.xyz";
const TITLE = "Elyperp | Perps on Hyperliquid for Elysium";
const DESCRIPTION = "Trade crypto, stock, index and gold perpetuals on Hyperliquid, built for the Elysium ecosystem.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", url: "/", siteName: "Elyperp", title: TITLE, description: DESCRIPTION },
  // Preview images come from src/app/opengraph-image.tsx and twitter-image.tsx.
  twitter: { card: "summary_large_image", site: "@elyperp", creator: "@elyperp", title: TITLE, description: DESCRIPTION },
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
