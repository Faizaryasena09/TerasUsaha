import React from "react";
import { AbsoluteFill, Audio, Easing, Sequence, staticFile, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SCENES, FPS, TOTAL_FRAMES } from "./data/timeline";
import { Opening } from "./scenes/Opening";
import { ProductIntro } from "./scenes/ProductIntro";
import { ProblemSolution } from "./scenes/ProblemSolution";
import { ProductOverview } from "./scenes/ProductOverview";
import { BuyerDemo } from "./scenes/BuyerDemo";
import { SellerDemo } from "./scenes/SellerDemo";
import { ValueProp } from "./scenes/ValueProp";
import { Closing } from "./scenes/Closing";
import { SubtitleOverlay } from "./components/SubtitleOverlay";
import captions from "./data/captions.json";

type Cue = { start: number; end: number; text: string };

const sceneComponents: Record<string, React.FC> = {
  s01: Opening,
  s02: ProductIntro,
  s03: ProblemSolution,
  s04: ProductOverview,
  s05: BuyerDemo,
  s06: SellerDemo,
  s07: ValueProp,
  s08: Closing,
};

function isDuringVoice(frame: number) {
  const t = frame / FPS;
  // duck when any caption is active (approximation of voice)
  return (captions as Cue[]).some((c) => t >= c.start - 0.15 && t <= c.end + 0.15);
}

const Music: React.FC = () => {
  const frame = useCurrentFrame();
  // simple ducking
  const duck = isDuringVoice(frame) ? 0.07 : 0.14;
  // fade in/out
  const fadeIn = interpolate(frame, [0, 90], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [TOTAL_FRAMES - 120, TOTAL_FRAMES - 10], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const vol = duck * fadeIn * fadeOut;
  return <Audio src={staticFile("assets/audio/bgm.m4a")} volume={vol} />;
};

const SFX: React.FC = () => {
  const clickFrames = [3726, 6555];
  return (
    <>
      {SCENES.map((s, i) => (
        <Sequence key={`whoosh-${s.id}`} from={s.startFrame} durationInFrames={18}>
          <Audio src={staticFile(i === 0 ? "assets/audio/sfx/impact.wav" : "assets/audio/sfx/whoosh.wav")} volume={i === 0 ? 0.55 : 0.42} />
        </Sequence>
      ))}
      {SCENES.filter((_, i) => i > 0 && i < SCENES.length - 1).map((s) => (
        <Sequence key={`pop-${s.id}`} from={s.startFrame + Math.floor(s.durationFrames * 0.45)} durationInFrames={10}>
          <Audio src={staticFile("assets/audio/sfx/pop.wav")} volume={0.2} />
        </Sequence>
      ))}
      {clickFrames.map((f, i) => (
        <Sequence key={`click-${i}`} from={f} durationInFrames={8}>
          <Audio src={staticFile("assets/audio/sfx/click.wav")} volume={0.45} />
        </Sequence>
      ))}
    </>
  );
};

const SceneWrap: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const enter = interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const exit = interpolate(frame, [durationInFrames - 16, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const scale = interpolate(frame, [0, durationInFrames], [1.012, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const y = interpolate(frame, [0, 18], [10, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return <AbsoluteFill style={{ opacity: Math.min(enter, exit), transform: `scale(${scale}) translateY(${y}px)` }}>{children}</AbsoluteFill>;
};

export const TerasUsahaVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0F2E20" }}>
      {SCENES.map((scene) => {
        const Comp = sceneComponents[scene.id];
        return (
          <Sequence key={scene.id} from={scene.startFrame} durationInFrames={scene.durationFrames} name={scene.id}>
            <SceneWrap>
              <Comp />
            </SceneWrap>
          </Sequence>
        );
      })}

      {/* Voice overs */}
      {SCENES.map((scene) => (
        <Sequence key={`vo-${scene.id}`} from={scene.audioStartFrame} durationInFrames={scene.durationFrames - (scene.audioStartFrame - scene.startFrame)} name={`vo-${scene.id}`}>
          <Audio src={staticFile(scene.audioFile)} volume={1} />
        </Sequence>
      ))}

      <Music />
      <SFX />
      {/* <SubtitleOverlay /> */}
    </AbsoluteFill>
  );
};
