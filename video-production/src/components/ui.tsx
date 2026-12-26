import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont as loadPlus } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { theme, fonts } from "../data/theme";

const plus = loadPlus();
const inter = loadInter();
export const fontFamilyHeading = plus.fontFamily;
export const fontFamilyBody = inter.fontFamily;

export const fade = (frame: number, start: number, duration = 20) =>
  interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

export const fadeOut = (frame: number, start: number, duration = 20) =>
  interpolate(frame, [start, start + duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });

export const slideUp = (frame: number, fps: number, delay = 0, distance = 40) => {
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 120, mass: 0.8 } });
  return { opacity: s, y: interpolate(s, [0, 1], [distance, 0]) };
};

export const PremiumBackground: React.FC<{
  variant?: "dark" | "light" | "forest";
  children?: React.ReactNode;
}> = ({ variant = "dark", children }) => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 600], [0, 24], { extrapolateRight: "extend" });
  const bg =
    variant === "light"
      ? `linear-gradient(180deg, ${theme.warmWhite} 0%, ${theme.cream} 100%)`
      : variant === "forest"
      ? `linear-gradient(160deg, ${theme.forestDeep} 0%, ${theme.forestDark} 100%)`
      : `linear-gradient(160deg, #102C20 0%, ${theme.forestDark} 100%)`;

  return (
    <AbsoluteFill style={{ background: bg, color: variant === "light" ? theme.ink : theme.cream, fontFamily: fontFamilyBody }}>
      {/* single soft ambient shape, very subtle */}
      <div
        style={{
          position: "absolute",
          top: variant === "light" ? -140 : -180,
          right: -120 + drift * 0.3,
          width: 720,
          height: 720,
          borderRadius: 999,
          background:
            variant === "light"
              ? "radial-gradient(circle, rgba(31,92,58,0.06) 0%, rgba(31,92,58,0) 72%)"
              : "radial-gradient(circle, rgba(212,162,74,0.10) 0%, rgba(212,162,74,0) 72%)",
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

export const LogoLockup: React.FC<{
  size?: number;
  showUii?: boolean;
  style?: React.CSSProperties;
  delay?: number;
  tone?: "light" | "dark";
}> = ({ size = 90, showUii = true, style, delay = 0, tone = "light" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 120 } });
  const line = tone === "dark" ? "rgba(28,42,34,0.18)" : "rgba(247,244,238,0.28)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 28, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [14, 0])}px)`, ...style }}>
      <Img src={staticFile("assets/logos/abkp.png")} style={{ width: size, height: size, objectFit: "contain" }} />
      {showUii && <div style={{ width: 1, height: size * 0.64, background: line }} />}
      {showUii && <Img src={staticFile("assets/logos/uii.png")} style={{ width: size, height: size, objectFit: "contain" }} />}
    </div>
  );
};

export const SectionTag: React.FC<{ text: string; delay?: number; light?: boolean }> = ({ text, delay = 0, light = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 140 } });
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 12, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [12, 0])}px)` }}>
      <div style={{ width: 24, height: 2, background: light ? theme.amberSoft : theme.forest, borderRadius: 2 }} />
      <span style={{ fontFamily: fontFamilyBody, fontSize: 16, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: light ? "rgba(247,244,238,0.72)" : theme.forest }}>
        {text}
      </span>
    </div>
  );
};

export const CinematicTitle: React.FC<{
  lines: string[];
  subtitle?: string;
  delay?: number;
  align?: "left" | "center";
  color?: string;
  subtitleColor?: string;
  size?: number;
}> = ({ lines, subtitle, delay = 0, align = "left", color = theme.cream, subtitleColor = "rgba(247,244,238,0.78)", size = 78 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ textAlign: align }}>
      {lines.map((line, i) => {
        const s = spring({ frame: frame - delay - i * 7, fps, config: { damping: 200, stiffness: 110, mass: 0.9 } });
        return (
          <div key={i} style={{ overflow: "hidden" }}>
            <div
              style={{
                fontFamily: fontFamilyHeading,
                fontSize: size,
                fontWeight: 800,
                lineHeight: 1.06,
                letterSpacing: "-0.035em",
                color,
                opacity: s,
                transform: `translateY(${interpolate(s, [0, 1], [56, 0])}px)`,
              }}
            >
              {line}
            </div>
          </div>
        );
      })}
      {subtitle && (
        <div
          style={{
            fontFamily: fontFamilyBody,
            fontSize: 28,
            lineHeight: 1.65,
            color: subtitleColor,
            marginTop: 28,
            maxWidth: 920,
            marginLeft: align === "center" ? "auto" : 0,
            marginRight: align === "center" ? "auto" : 0,
            opacity: fade(frame, delay + lines.length * 7 + 10, 24),
            transform: `translateY(${interpolate(fade(frame, delay + lines.length * 7 + 10, 24), [0, 1], [16, 0])}px)`,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};

export const BrowserFrame: React.FC<{
  src: string;
  type?: "video" | "image";
  startFrom?: number;
  width?: number;
  height?: number;
  top?: number;
  left?: number;
  scale?: number;
  delay?: number;
  label?: string;
  videoPlaybackRate?: number;
  fit?: "cover" | "contain";
}> = ({ src, type = "video", startFrom = 0, width = 1320, height = 760, top = 160, left = 300, scale = 1, delay = 0, label, videoPlaybackRate = 1, fit = "contain" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 220, stiffness: 90, mass: 1 } });
  return (
    <div
      style={{
        position: "absolute",
        top,
        left,
        width,
        height,
        borderRadius: 24,
        overflow: "hidden",
        background: "#F6F7F4",
        boxShadow: "0 24px 70px rgba(16,40,28,0.16)",
        border: "1px solid rgba(28,42,34,0.10)",
        opacity: s,
        transform: `translateY(${interpolate(s, [0, 1], [36, 0])}px) scale(${interpolate(s, [0, 1], [0.985, 1]) * scale})`,
        transformOrigin: "center center",
      }}
    >
      <div style={{ height: 44, background: "#FBFAF7", display: "flex", alignItems: "center", padding: "0 18px", gap: 8, borderBottom: "1px solid rgba(28,42,34,0.08)" }}>
        <div style={{ width: 9, height: 9, borderRadius: 10, background: "#E7E3DA" }} />
        <div style={{ width: 9, height: 9, borderRadius: 10, background: "#E7E3DA" }} />
        <div style={{ width: 9, height: 9, borderRadius: 10, background: "#E7E3DA" }} />
        <div style={{ marginLeft: 14, fontFamily: fontFamilyBody, fontSize: 13, color: "rgba(28,42,34,0.52)", letterSpacing: "0.01em" }}>
          {label ?? "terasusaha.id"}
        </div>
      </div>
      <div style={{ width: "100%", height: height - 44, overflow: "hidden", background: "#EEF2EE" }}>
        {type === "video" ? (
          <OffthreadVideo src={staticFile(src)} startFrom={startFrom} playbackRate={videoPlaybackRate} style={{ width: "100%", height: "100%", objectFit: fit, background: "#EEF2EE" }} muted />
        ) : (
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: fit, background: "#EEF2EE" }} />
        )}
      </div>
    </div>
  );
};

export const FeaturePill: React.FC<{ text: string; active?: boolean }> = ({ text, active }) => (
  <div style={{
    padding: "14px 18px",
    borderRadius: 14,
    background: active ? "rgba(31,92,58,0.1)" : "rgba(28,42,34,0.03)",
    border: `1px solid ${active ? "rgba(31,92,58,0.22)" : "rgba(28,42,34,0.08)"}`,
    fontFamily: fontFamilyBody,
    fontSize: 17,
    color: active ? theme.forest : theme.ink,
    fontWeight: active ? 700 : 500,
  }}>
    {text}
  </div>
);
