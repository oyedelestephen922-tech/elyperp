// Renders scripts/brand/og-card.html to public/og/perpink-card-v2.png (needs Chrome + playwright).
// X caches card images by URL: if you change the picture, save it under a NEW file name and update layout.tsx.
import { chromium } from "playwright";
import path from "path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
await pg.goto("file://" + path.join(root, "scripts/brand/og-card.html"));
await pg.evaluate(() => document.fonts.ready);
await pg.screenshot({ path: path.join(root, "public/og/perpink-card-v2.png"), type: "png" });
await b.close();
