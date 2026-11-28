// HTML size budget: lists out/**/index.html above the limit. Warn-only unless --strict.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const LIMIT = 300 * 1024;
const strict = process.argv.includes("--strict");
const root = new URL("../out", import.meta.url).pathname;

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name === "index.html") yield p;
  }
}

const over = [...walk(root)]
  .map((p) => ({ p: p.slice(root.length), kb: statSync(p).size / 1024 }))
  .filter((f) => f.kb * 1024 > LIMIT)
  .sort((a, b) => b.kb - a.kb);

for (const f of over.slice(0, 20)) console.log(`::warning::${f.p} is ${f.kb.toFixed(0)} KB (> ${LIMIT / 1024} KB)`);
console.log(`${over.length} index.html file(s) over ${LIMIT / 1024} KB`);
if (strict && over.length) process.exit(1);
