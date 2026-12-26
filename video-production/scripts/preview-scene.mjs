import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("output/previews", { recursive: true });

const scene = process.argv[2];
const map = {
  opening: "0-406",
  s01: "0-406",
  intro: "407-951",
  s02: "407-951",
  problem: "952-1789",
  s03: "952-1789",
  overview: "1790-2917",
  s04: "1790-2917",
  buyer: "2918-4238",
  s05: "2918-4238",
  seller: "4239-5395",
  s06: "4239-5395",
  value: "5396-6119",
  s07: "5396-6119",
  closing: "6120-6759",
  s08: "6120-6759",
  promo: "407-1789",
  promotional: "407-1789",
  allshort: "0-900",
};

const frames = map[scene];
if (!frames) {
  console.error("Unknown scene. Use: opening|intro|problem|overview|buyer|seller|value|closing|promo");
  process.exit(1);
}

const out = `output/previews/${scene}-preview.mp4`;
const cmd = `npx remotion render src/index.ts TerasUsahaDemo ${out} --frames=${frames} --codec=h264 --crf=30 --scale=0.5 --concurrency=1 --audio-codec=aac --audio-bitrate=128k`;
console.log(cmd);
execSync(cmd, { stdio: "inherit" });
