import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "www");

const FILES_TO_COPY = [
  "index.html",
  "manifest.json",
  "sw.js",
  "favicon.svg",
  "favicon.ico",
  "favicon.png",
];

const DIRS_TO_COPY = ["styles", "js", "data", "icons"];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const file of FILES_TO_COPY) {
  const src = path.join(rootDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(outDir, file));
  }
}

for (const dir of DIRS_TO_COPY) {
  const src = path.join(rootDir, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(outDir, dir), { recursive: true });
  }
}

console.log("Prepared Capacitor web directory: www/");
