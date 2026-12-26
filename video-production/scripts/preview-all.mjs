import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
mkdirSync("output/previews", { recursive: true });
const scenes = ["opening","intro","problem","overview","buyer","seller","value","closing"];
for (const s of scenes) {
  console.log(`\n=== Preview ${s} ===`);
  execSync(`node scripts/preview-scene.mjs ${s}`, { stdio: "inherit" });
}
console.log("Semua preview selesai. Cek folder output/previews/");
