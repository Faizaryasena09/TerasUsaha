import React from "react";
import { Composition } from "remotion";
import { TerasUsahaVideo } from "./Video";
import { defaultTimeline, FPS, HEIGHT, WIDTH } from "./data/timeline";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TerasUsahaDemo"
        component={TerasUsahaVideo}
        durationInFrames={defaultTimeline.totalFrames}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
    </>
  );
};
