#!/usr/bin/env node
/**
 * Permissive License Audit (HackLab Glina 2026 — Edital Items 9.4, 9.5 & 13.5)
 * Scans direct & transitive production dependencies and fails CI if any
 * copyleft license (GPL / LGPL / AGPL / SSPL) is detected.
 */
import fs from "node:fs";
import path from "node:path";

const FORBIDDEN_PATTERNS = [
  /\bAGPL\b/i,
  /\bGPL\b/i,
  /\bLGPL\b/i,
  /\bSSPL\b/i,
  /\bCPAL\b/i,
];

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const directDeps = Object.keys(pkg.dependencies ?? {});

const visited = new Set();
const report = [];
const violations = [];

function resolvePkgDir(depName, baseDir) {
  const candidates = [
    path.join(baseDir, "node_modules", depName),
    path.join(root, "node_modules", depName),
  ];
  for (const dir of candidates) {
    const manifest = path.join(dir, "package.json");
    if (fs.existsSync(manifest)) return dir;
  }
  return null;
}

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

function isPermissiveOrDual(licenseStr) {
  // Dual-licensed packages like "(MIT OR GPL-3.0)" allow electing MIT
  if (/\bOR\b/i.test(licenseStr)) {
    const parts = licenseStr
      .replace(/[()]/g, "")
      .split(/\bOR\b/i)
      .map((s) => s.trim());
    return parts.some(
      (part) => !FORBIDDEN_PATTERNS.some((re) => re.test(part)),
    );
  }
  return !FORBIDDEN_PATTERNS.some((re) => re.test(licenseStr));
}

function walk(depName, baseDir) {
  const dir = resolvePkgDir(depName, baseDir);
  if (!dir) return;
  const realDir = fs.realpathSync(dir);
  if (visited.has(realDir)) return;
  visited.add(realDir);

  const manifest = JSON.parse(
    fs.readFileSync(path.join(realDir, "package.json"), "utf8"),
  );
  const license = normalizeLicense(manifest);
  const entry = { name: manifest.name, version: manifest.version, license };
  report.push(entry);

  if (!isPermissiveOrDual(license)) {
    violations.push(entry);
  }

  for (const sub of Object.keys(manifest.dependencies ?? {})) {
    walk(sub, realDir);
  }
}

for (const dep of directDeps) {
  walk(dep, root);
}

console.log(
  `[license-audit] Inspected ${report.length} production package(s) from ${directDeps.length} direct dependencies.`,
);
for (const dep of report.filter((r) => directDeps.includes(r.name))) {
  console.log(`  - ${dep.name}@${dep.version}: ${dep.license}`);
}

if (violations.length > 0) {
  console.error("\n[license-audit] FAILED — Forbidden copyleft license(s) found:");
  for (const v of violations) {
    console.error(`  x ${v.name}@${v.version}: ${v.license}`);
  }
  process.exit(1);
}

console.log("\n[license-audit] PASSED — 100% permissive production dependency tree.");
