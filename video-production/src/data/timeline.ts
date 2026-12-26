export type SceneTiming = {
  id: string;
  startFrame: number;
  durationFrames: number;
  audioFile: string;
  audioStartFrame: number;
  voDuration: number;
};

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const TOTAL_FRAMES = 8899;

export const SCENES: SceneTiming[] = [
  { id: "s01", startFrame: 0, durationFrames: 347, audioFile: "assets/audio/s01.mp3", audioStartFrame: 24, voDuration: 9.552 },
  { id: "s02", startFrame: 347, durationFrames: 494, audioFile: "assets/audio/s02.mp3", audioStartFrame: 359, voDuration: 15.072 },
  { id: "s03", startFrame: 841, durationFrames: 1014, audioFile: "assets/audio/s03.mp3", audioStartFrame: 853, voDuration: 32.184 },
  { id: "s04", startFrame: 1855, durationFrames: 1016, audioFile: "assets/audio/s04.mp3", audioStartFrame: 1867, voDuration: 32.28 },
  { id: "s05", startFrame: 2871, durationFrames: 2097, audioFile: "assets/audio/s05.mp3", audioStartFrame: 2883, voDuration: 67.992 },
  { id: "s06", startFrame: 4968, durationFrames: 2149, audioFile: "assets/audio/s06.mp3", audioStartFrame: 4980, voDuration: 69.72 },
  { id: "s07", startFrame: 7117, durationFrames: 1205, audioFile: "assets/audio/s07.mp3", audioStartFrame: 7129, voDuration: 38.568 },
  { id: "s08", startFrame: 8322, durationFrames: 577, audioFile: "assets/audio/s08.mp3", audioStartFrame: 8340, voDuration: 17.04 },
];


export const defaultTimeline = {
  fps: FPS,
  width: WIDTH,
  height: HEIGHT,
  totalFrames: TOTAL_FRAMES,
  scenes: SCENES,
};
