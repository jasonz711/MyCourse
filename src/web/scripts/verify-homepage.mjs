import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const OUT = process.argv[2] ?? ".";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const consoleErrors = [];

// Desktop
const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await desktop.newPage();
page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
page.on("pageerror", (err) => consoleErrors.push(String(err)));
await page.goto("http://localhost:3000/", { waitUntil: "load" });
await page.waitForTimeout(2500); // let streaming finish + fonts settle
await page.screenshot({ path: `${OUT}/homepage-desktop.png`, fullPage: true });

// Mobile
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mpage = await mobile.newPage();
await mpage.goto("http://localhost:3000/", { waitUntil: "load" });
await mpage.waitForTimeout(2000);
await mpage.screenshot({ path: `${OUT}/homepage-mobile.png`, fullPage: true });

// /zh/ rewrite + locale cookie
const zhCtx = await browser.newContext();
const zhPage = await zhCtx.newPage();
await zhPage.goto("http://localhost:3000/zh/", { waitUntil: "load" });
await zhPage.waitForTimeout(1500);
const cookies = await zhPage.context().cookies();
const localeCookie = cookies.find((c) => c.name === "locale");
const h1 = await zhPage.locator("h1").first().textContent();
await zhPage.screenshot({ path: `${OUT}/homepage-zh.png`, fullPage: false });

console.log(JSON.stringify({
  consoleErrors,
  zhLocaleCookie: localeCookie?.value ?? null,
  zhH1: h1?.trim(),
}, null, 2));

await browser.close();