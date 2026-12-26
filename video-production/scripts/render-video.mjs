import { execSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "output");
mkdirSync(outDir, { recursive: true });

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: "inherit", cwd: root });
}

// Regenerate timeline/subtitles if voice metadata exists
if (existsSync(path.join(root, "assets/audio/voice-meta.json"))) {
  run("python scripts/build_timeline.py");
  run("python scripts/write_timeline_ts.py");
  run("python scripts/generate_subtitles.py");
}

run("npx remotion render src/index.ts TerasUsahaDemo output/final_video.mp4 --codec=h264 --crf=18 --pixel-format=yuv420p --audio-codec=aac --audio-bitrate=192k --concurrency=2");

console.log("\nRender selesai: output/final_video.mp4");
