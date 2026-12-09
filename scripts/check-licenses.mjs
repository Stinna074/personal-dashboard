// Lists the licence of every package that `npm install` puts in node_modules,
// and warns about any licence that is not a common permissive one.
// Run with: npm run licenses
import { readFileSync } from "node:fs";

const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
const PERMISSIVE = new Set([
  "MIT", "MIT-0", "ISC", "0BSD", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "Unlicense", "CC0-1.0",
  "BlueOak-1.0.0", "Python-2.0", "CC-BY-4.0", "OFL-1.1", "Zlib", "BSD-3-Clause-Clear",
]);

const counts = new Map();
const review = [];
for (const [path, info] of Object.entries(lock.packages ?? {})) {
  if (!path) continue; // the project itself
  const name = path.split("node_modules/").at(-1);
  let license = info.license ?? "UNKNOWN";
  if (typeof license === "object") license = license.type ?? "UNKNOWN";
  counts.set(license, (counts.get(license) ?? 0) + 1);
  // "A OR B" is fine when either side is permissive; "A AND B" needs both.
  const parts = String(license).replace(/[()]/g, "").split(/\s+(OR|AND)\s+/);
  const ok = /\sAND\s/.test(license) ? parts.filter((x) => x !== "AND").every((x) => PERMISSIVE.has(x)) : parts.some((x) => PERMISSIVE.has(x));
  if (!ok) review.push(`${name}@${info.version ?? "?"}: ${license}${info.optional ? " (optional)" : ""}${info.dev ? " (dev only)" : ""}`);
}

console.log("Licences of all installed packages:");
for (const [license, n] of [...counts].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${license}`);
if (review.length) {
  console.log(`\nCheck these ${review.length} by hand (not a common permissive licence):`);
  for (const line of review.sort()) console.log("  " + line);
} else {
  console.log("\nAll packages use common permissive licences.");
}
