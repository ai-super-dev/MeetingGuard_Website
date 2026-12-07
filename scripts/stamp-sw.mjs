// Runs after `next build` (npm "postbuild"). Writes this build's version into
// out/sw.js, so every deploy that changes a page is a new service worker,
// which stores a fresh copy of the offline screen (public/offline.html).
// The version is a hash of every page, and the pages name every script and
// style by its content hash, so any change of the site changes it.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

const out = join(process.cwd(), "out");
const swPath = join(out, "sw.js");

const pages = (await readdir(out, { withFileTypes: true, recursive: true }))
  .filter((e) => e.isFile() && e.name.endsWith(".html"))
  .map((e) => join(e.parentPath, e.name))
  .sort();
const hash = createHash("sha256");
for (const page of pages) {
  hash.update(relative(out, page));
  hash.update(await readFile(page));
}
const version = hash.digest("hex").slice(0, 12);

const sw = await readFile(swPath, "utf8");
const marker = 'const VERSION = "dev";';
if (!sw.includes(marker)) throw new Error(`stamp-sw: ${marker} not found in out/sw.js`);
await writeFile(swPath, sw.replace(marker, `const VERSION = "${version}";`));
console.log(`stamp-sw: out/sw.js is version ${version} (${pages.length} pages)`);
