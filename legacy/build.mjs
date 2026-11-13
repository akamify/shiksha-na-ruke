import { cp, mkdir, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
const root = process.cwd();
const dist = resolve(root, "dist");
await mkdir(dist, { recursive: true });
for (const name of ["index.html", "styles.css", "script.js"]) {
  await copyFile(resolve(root, name), resolve(dist, name));
}
await cp(resolve(root, "assets"), resolve(dist, "assets"), {recursive: true, force: true});
console.log("Prepared static site in dist/");
