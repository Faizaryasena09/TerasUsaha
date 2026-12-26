import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, LogoLockup, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { theme } from "../data/theme";

export const Opening: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 200, stiffness: 80, mass: 1.1 } });
  const titleIn = spring({ frame: frame - 28, fps, config: { damping: 220, stiffness: 90, mass: 1 } });
  const name1 = spring({ frame: frame - 78, fps, config: { damping: 220, stiffness: 100 } });
  const name2 = spring({ frame: frame - 90, fps, config: { damping: 220, stiffness: 100 } });
  const schoolIn = spring({ frame: frame - 112, fps, config: { damping: 220, stiffness: 100 } });
  const lineW = interpolate(frame, [58, 100], [0, 140], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const out = interpolate(frame, [durationInFrames - 18, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bgScale = interpolate(frame, [0, durationInFrames], [1.04, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });

  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ transform: `scale(${bgScale})` }}>
        <PremiumBackground variant="dark">
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ opacity: enter, transform: `translateY(${interpolate(enter, [0, 1], [20, 0])}px)` }}>
              <LogoLockup size={108} showUii delay={8} style={{ marginBottom: 44 }} />
            </div>

            <div style={{ overflow: "hidden", marginBottom: 18 }}>
              <div style={{ fontFamily: fontFamilyBody, fontSize: 17, letterSpacing: "0.34em", color: "rgba(247,244,238,0.58)", textTransform: "uppercase", opacity: interpolate(frame, [18, 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), transform: `translateY(${interpolate(frame, [18, 36], [24, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) })}px)` }}>
                Mempersembahkan
              </div>
            </div>

            <div style={{ overflow: "hidden" }}>
              <div style={{ fontFamily: fontFamilyHeading, fontSize: 100, fontWeight: 800, color: theme.cream, letterSpacing: "-0.045em", lineHeight: 1, opacity: titleIn, transform: `translateY(${interpolate(titleIn, [0, 1], [90, 0])}px)` }}>
                ARWESTCODE
              </div>
            </div>

            <div style={{ width: lineW, height: 2, background: theme.amberSoft, marginTop: 30, marginBottom: 30, borderRadius: 2, opacity: 0.9 }} />

            <div style={{ fontFamily: fontFamilyBody, fontSize: 32, color: "rgba(247,244,238,0.92)", lineHeight: 1.7, textAlign: "center" }}>
              <div style={{ overflow: "hidden" }}>
                <div style={{ opacity: name1, transform: `translateY(${interpolate(name1, [0, 1], [36, 0])}px)` }}>Girindhra Luhpari Abdullah</div>
              </div>
              <div style={{ overflow: "hidden" }}>
                <div style={{ opacity: name2, transform: `translateY(${interpolate(name2, [0, 1], [36, 0])}px)` }}>Faiz Resta Aryasena</div>
              </div>
            </div>

            <div style={{ marginTop: 26, overflow: "hidden" }}>
              <div style={{ fontFamily: fontFamilyBody, fontSize: 21, color: "rgba(247,244,238,0.6)", letterSpacing: "0.01em", opacity: schoolIn, transform: `translateY(${interpolate(schoolIn, [0, 1], [24, 0])}px)` }}>
                SMA IT Abu Bakar Boarding School Kulon Progo
              </div>
            </div>
          </div>
        </PremiumBackground>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
