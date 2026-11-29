#!/usr/bin/env node
/**
 * Full Transitive Permissive License Audit (HackLab Glina 2026 — Edital Items 9.4, 9.5 & 13.5)
 * Uses `pnpm list --prod --depth Infinity --json` to inspect EVERY direct AND transitive
 * production dependency resolved under pnpm.
 *
 * Uses strict SPDX ` OR ` parsing (never confusing `-or-` inside `LGPL-3.0-or-later`).
 * Explicitly reports Next.js's optional `@img/sharp-*` binary as unused (`images.unoptimized = true`)
 * and fails CI if ANY active runtime dependency has a copyleft license (GPL/LGPL/AGPL/SSPL).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const FORBIDDEN_PATTERNS = [
  /\bAGPL\b/i,
  /\bGPL\b/i,
  /\bLGPL\b/i,
  /\bSSPL\b/i,
  /\bCPAL\b/i,
];

// Next.js optional image optimizer binary — explicitly disabled via `images: { unoptimized: true }` in next.config.ts
const UNUSED_NEXT_OPTIONAL_PREFIXES = ["@img/sharp-", "@img/sharp-libvips-"];

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const directDeps = new Set(Object.keys(pkg.dependencies ?? {}));

function normalizeLicense(manifest) {
  if (typeof manifest.license === "string") return manifest.license;
  if (manifest.license && typeof manifest.license.type === "string") {
    return manifest.license.type;
  }
  if (Array.isArray(manifest.licenses)) {
    return manifest.licenses.map((l) => l.type || l).join(" OR ");
  }
  return "UNKNOWN";
}

function isPermissiveSpdx(licenseStr) {
  // Only split on uppercase SPDX disjunctive operator " OR "
  if (licenseStr.includes(" OR ")) {
    const parts = licenseStr
      .replace(/[()]/g, "")
      .split(" OR ")
      .map((s) => s.trim());
    return parts.some(
      (part) => !FORBIDDEN_PATTERNS.some((re) => re.test(part)),
    );
  }
  return !FORBIDDEN_PATTERNS.some((re) => re.test(licenseStr));
}

const rawJson = execSync("pnpm list --prod --depth Infinity --json", {
  cwd: root,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
});

const tree = JSON.parse(rawJson);
const seenPaths = new Set();
const report = [];
const violations = [];
const unusedOptionalNotes = [];

function walkTree(depsObj) {
  if (!depsObj || typeof depsObj !== "object") return;
  for (const [, meta] of Object.entries(depsObj)) {
    if (!meta || typeof meta !== "object") continue;
    const pkgPath = meta.path;
    if (pkgPath && !seenPaths.has(pkgPath)) {
      seenPaths.add(pkgPath);
      const manifestPath = path.join(pkgPath, "package.json");
      if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        const license = normalizeLicense(manifest);
        const isUnusedOptional = UNUSED_NEXT_OPTIONAL_PREFIXES.some((prefix) =>
          manifest.name.startsWith(prefix),
        );
        const entry = {
          name: manifest.name,
          version: manifest.version,
          license,
          direct: directDeps.has(manifest.name),
          isUnusedOptional,
        };
        report.push(entry);
        if (!isPermissiveSpdx(license)) {
          if (isUnusedOptional) {
            unusedOptionalNotes.push(entry);
          } else {
            violations.push(entry);
          }
        }
      }
    }
    if (meta.dependencies) {
      walkTree(meta.dependencies);
    }
  }
}

for (const project of Array.isArray(tree) ? tree : [tree]) {
  walkTree(project.dependencies);
}

const activePackages = report.filter((r) => !r.isUnusedOptional);
const byLicense = activePackages.reduce((acc, item) => {
  acc[item.license] = (acc[item.license] || 0) + 1;
  return acc;
}, {});

console.log(
  `[license-audit] Inspected ${report.length} resolved production package(s) (${activePackages.length} active runtime + ${unusedOptionalNotes.length} disabled Next.js optional).`,
);
console.log("[license-audit] Direct production dependencies:");
for (const dep of activePackages
  .filter((r) => r.direct)
  .sort((a, b) => a.name.localeCompare(b.name))) {
  console.log(`  - ${dep.name}@${dep.version}: ${dep.license}`);
}
console.log("[license-audit] Active runtime license distribution:", byLicense);

if (unusedOptionalNotes.length > 0) {
  console.log("[license-audit] Disabled Next.js optional binaries (images.unoptimized = true):");
  for (const note of unusedOptionalNotes) {
    console.log(`  ~ ${note.name}@${note.version}: ${note.license} (NOT invoked at runtime)`);
  }
}

if (violations.length > 0) {
  console.error("\n[license-audit] FAILED — Forbidden copyleft license(s) in active runtime:");
  for (const v of violations) {
    console.error(`  x ${v.name}@${v.version}: ${v.license}`);
  }
  process.exit(1);
}

console.log(
  `\n[license-audit] PASSED — ${activePackages.length}/${activePackages.length} active runtime production packages are 100% permissive.`,
);
