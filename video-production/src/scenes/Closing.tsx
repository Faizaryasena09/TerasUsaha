import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, LogoLockup, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { theme } from "../data/theme";

export const Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const title = spring({ frame: frame - 20, fps, config: { damping: 200, stiffness: 90 } });
  const tagline = spring({ frame: frame - 55, fps, config: { damping: 200, stiffness: 100 } });
  const team = spring({ frame: frame - 110, fps, config: { damping: 200, stiffness: 110 } });
  const fadeOut = interpolate(frame, [durationInFrames - 45, durationInFrames - 5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      <PremiumBackground variant="dark">
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <LogoLockup size={96} showUii delay={0} style={{ marginBottom: 40 }} />

          <div style={{ fontFamily: fontFamilyHeading, fontSize: 100, fontWeight: 800, color: theme.cream, letterSpacing: "-0.04em", opacity: title, transform: `translateY(${interpolate(title, [0, 1], [40, 0])}px)` }}>
            TERAS<span style={{ color: theme.amberSoft }}>USAHA</span>
          </div>

          <div style={{ marginTop: 26, fontFamily: fontFamilyBody, fontSize: 30, color: "rgba(247,244,238,0.84)", lineHeight: 1.6, textAlign: "center", maxWidth: 1000, opacity: tagline, transform: `translateY(${interpolate(tagline, [0, 1], [20, 0])}px)` }}>
            Bersama Mendukung Produk Lokal, Bersama Mengembangkan Usaha.
          </div>

          <div style={{ width: 160, height: 1, background: "rgba(212,162,74,0.45)", margin: "38px 0" }} />

          <div style={{ fontFamily: fontFamilyHeading, fontSize: 30, fontWeight: 700, color: theme.amberSoft, letterSpacing: "0.08em", opacity: team, marginBottom: 16, transform: `translateY(${interpolate(team, [0, 1], [16, 0])}px)` }}>
            ARWESTCODE
          </div>
          <div style={{ fontFamily: fontFamilyBody, fontSize: 24, color: "rgba(247,244,238,0.9)", lineHeight: 1.9, textAlign: "center", opacity: team, transform: `translateY(${interpolate(team, [0, 1], [16, 0])}px)` }}>
            <div>Girindhra Luhpari Abdullah</div>
            <div>Faiz Resta Aryasena</div>
            <div style={{ marginTop: 10, color: "rgba(247,244,238,0.62)", fontSize: 20 }}>SMA IT Abu Bakar Boarding School Kulon Progo</div>
          </div>
        </div>
      </PremiumBackground>
    </AbsoluteFill>
  );
};

