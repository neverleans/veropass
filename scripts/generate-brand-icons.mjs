#!/usr/bin/env node
/**
 * Deterministic Brand Raster Generator for VeroPass.
 * Renders crisp PNG app icons (180x180 Apple Touch, 192x192, 512x512)
 * and a multi-resolution favicon.ico (16x16 + 32x32) directly from
 * the master vector SVGs using headless Chromium (Playwright devDependency).
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = process.cwd();
const iconSvg = fs.readFileSync(path.join(root, "public", "brand", "veropass-icon.svg"), "utf8");
const faviconSvg = fs.readFileSync(path.join(root, "src", "app", "icon.svg"), "utf8");

/**
 * Builds a standards-compliant ICO container embedding PNG frames
 * (supported by all modern browsers, Windows, macOS, and crawlers).
 */
function packPngsToIco(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(frames.length, 4);

  const dirEntries = [];
  let offset = 6 + frames.length * 16;

  for (const { size, png } of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8); // image data size
    entry.writeUInt32LE(offset, 12); // image data offset
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...frames.map((f) => f.png)]);
}

async function renderSvgToPng(page, svgMarkup, size, { opaqueBg = null } = {}) {
  await page.setViewportSize({ width: size, height: size });
  const bgStyle = opaqueBg ? `background:${opaqueBg};` : "background:transparent;";
  await page.setContent(
    `<!doctype html><html><head><style>
      html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;${bgStyle}display:flex;align-items:center;justify-content:center;}
      svg{width:${size}px;height:${size}px;display:block;}
    </style></head><body>${svgMarkup}</body></html>`,
    { waitUntil: "load" },
  );
  return page.screenshot({
    type: "png",
    omitBackground: !opaqueBg,
    clip: { x: 0, y: 0, width: size, height: size },
  });
}

// Apple Touch Icon requires full-bleed opaque background (iOS clips corners natively)
const appleTouchSvg = iconSvg
  .replace(/rx="15"/g, 'rx="0"')
  .replace(/x="1\.5" y="1\.5" width="61" height="61"/g, 'x="0" y="0" width="64" height="64"')
  .replace(/stroke="url\(#vp-border\)" stroke-width="1\.25"/g, "");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });

  const png512 = await renderSvgToPng(page, iconSvg, 512);
  const png192 = await renderSvgToPng(page, iconSvg, 192);
  const apple180 = await renderSvgToPng(page, appleTouchSvg, 180, { opaqueBg: "#080e1a" });
  const ico32 = await renderSvgToPng(page, faviconSvg, 32);
  const ico16 = await renderSvgToPng(page, faviconSvg, 16);

  fs.writeFileSync(path.join(root, "public", "brand", "icon-512.png"), png512);
  fs.writeFileSync(path.join(root, "public", "brand", "icon-192.png"), png192);
  fs.writeFileSync(path.join(root, "src", "app", "apple-icon.png"), apple180);
  fs.writeFileSync(
    path.join(root, "src", "app", "favicon.ico"),
    packPngsToIco([
      { size: 16, png: ico16 },
      { size: 32, png: ico32 },
    ]),
  );

  console.log("[brand-icons] Generated icon-512.png, icon-192.png, src/app/apple-icon.png, src/app/favicon.ico");
} finally {
  await browser.close();
}
