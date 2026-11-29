import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import {
  VEROPASS_BRAND_TOKENS,
  VeroPassMark,
  VeroPassWordmark,
} from "@/components/VeroPassLogo";

const ROOT = process.cwd();

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  // PNG 8-byte signature: 89 50 4E 47 0D 0A 1A 0A
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  // IHDR width & height at bytes 16..23 (big-endian uint32)
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe("VeroPass Brand Identity Assets & Components", () => {
  it("ships all required SVG brand kit assets with valid viewBox and no embedded scripts", () => {
    const svgFiles = [
      "src/app/icon.svg",
      "public/brand/veropass-mark.svg",
      "public/brand/veropass-icon.svg",
      "public/brand/veropass-logo-dark.svg",
      "public/brand/veropass-logo-light.svg",
    ];

    for (const rel of svgFiles) {
      const fullPath = path.join(ROOT, rel);
      expect(fs.existsSync(fullPath), `${rel} must exist`).toBe(true);
      const xml = fs.readFileSync(fullPath, "utf8");
      expect(xml).toContain("<svg");
      expect(xml).toContain("</svg>");
      expect(xml).toMatch(/viewBox="0 0 \d+ \d+"/);
      expect(xml.toLowerCase()).not.toContain("<script");
      expect(xml.toLowerCase()).not.toContain("onload=");
    }
  });

  it("ships valid raster app icons (PNG 180/192/512, multi-frame ICO 16+32, and JPEG OG cover)", () => {
    expect(readPngDimensions(path.join(ROOT, "src/app/apple-icon.png"))).toEqual({
      width: 180,
      height: 180,
    });
    expect(readPngDimensions(path.join(ROOT, "public/brand/icon-192.png"))).toEqual({
      width: 192,
      height: 192,
    });
    expect(readPngDimensions(path.join(ROOT, "public/brand/icon-512.png"))).toEqual({
      width: 512,
      height: 512,
    });

    // Multi-frame ICO binary header: reserved=0, type=1, count>=2
    const ico = fs.readFileSync(path.join(ROOT, "src/app/favicon.ico"));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(2);

    // JPEG SOI header: FF D8 FF
    const og = fs.readFileSync(path.join(ROOT, "public/brand/veropass-og.jpg"));
    expect(og.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    expect(og.length).toBeGreaterThan(20_000);
  });

  it("exposes a valid PWA manifest whose declared icons all exist on disk", () => {
    const m = manifest();
    expect(m.short_name).toBe("VeroPass");
    expect(m.background_color).toBe(VEROPASS_BRAND_TOKENS.colors.obsidian);
    expect(m.theme_color).toBe(VEROPASS_BRAND_TOKENS.colors.obsidian);
    expect(m.icons && m.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of m.icons ?? []) {
      const diskPath = path.join(ROOT, "public", icon.src.replace(/^\//, ""));
      expect(fs.existsSync(diskPath), `Manifest icon ${icon.src} must exist under public/`).toBe(
        true,
      );
    }
  });

  it("renders unique SVG defs IDs across multiple VeroPassMark instances and proper accessibility semantics", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        "div",
        null,
        React.createElement(VeroPassMark, { size: 46, container: true, decorative: true }),
        React.createElement(VeroPassMark, { size: 22, variant: "compact", label: "VeroPass icon" }),
        React.createElement(VeroPassMark, { size: 64, variant: "monochrome", decorative: true }),
        React.createElement(VeroPassWordmark, { as: "h1", size: "md" }),
      ),
    );

    // Collect every id="..." inside <defs>
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThanOrEqual(16);
    expect(new Set(ids).size).toBe(ids.length);

    // Accessibility: decorative marks use aria-hidden="true"; non-decorative mark has role="img" + aria-label
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="VeroPass icon"');

    // Wordmark renders single accessible VeroPass heading
    expect(html).toMatch(/<h1[^>]*>Vero<span[^>]*>Pass<\/span><\/h1>/);
  });
});
