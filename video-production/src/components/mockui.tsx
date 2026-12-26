import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { fontFamilyBody, fontFamilyHeading } from "./ui";
import { theme } from "../data/theme";

type CardProps = { style?: React.CSSProperties; children?: React.ReactNode };
export const UiCard: React.FC<CardProps> = ({ style, children }) => (
  <div style={{ background: "rgba(255,255,255,0.96)", border: "1px solid rgba(28,42,34,0.08)", borderRadius: 24, boxShadow: "0 18px 50px rgba(16,40,28,0.08)", ...style }}>{children}</div>
);

export const Pill: React.FC<{ label: string; tone?: "green" | "amber" | "soft" }> = ({ label, tone = "soft" }) => {
  const map = {
    green: { bg: "rgba(31,92,58,0.10)", fg: theme.forest, bd: "rgba(31,92,58,0.18)" },
    amber: { bg: "rgba(212,162,74,0.14)", fg: "#9A6A12", bd: "rgba(212,162,74,0.24)" },
    soft: { bg: "rgba(28,42,34,0.04)", fg: theme.inkMuted, bd: "rgba(28,42,34,0.08)" },
  }[tone];
  return <div style={{ padding: "8px 14px", borderRadius: 999, background: map.bg, color: map.fg, border: `1px solid ${map.bd}`, fontFamily: fontFamilyBody, fontSize: 14, fontWeight: 600 }}>{label}</div>;
};

export const AppShell: React.FC<{ title: string; active?: string; style?: React.CSSProperties; children?: React.ReactNode; delay?: number }> = ({ title, active, style, children, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 220, stiffness: 90, mass: 1 } });
  const nav = ["Beranda", "Jelajah", "Toko", "Pesanan", "Dompet"];
  return (
    <UiCard style={{ width: 1180, height: 700, overflow: "hidden", opacity: s, transform: `translateY(${interpolate(s, [0, 1], [30, 0])}px) scale(${interpolate(s, [0, 1], [0.985, 1])})`, ...style }}>
      <div style={{ height: 72, padding: "0 28px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid rgba(28,42,34,0.08)", background: "#FCFCF9" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 36, height: 36, borderRadius: 12, background: theme.forest, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: fontFamilyHeading, fontWeight: 800, fontSize: 16 }}>T</div>
          <div style={{ fontFamily: fontFamilyHeading, fontSize: 24, fontWeight: 800, color: theme.ink, letterSpacing: "-0.03em" }}>TerasUsaha</div>
        </div>
        <div style={{ display: "flex", gap: 22 }}>
          {nav.map((n) => (
            <div key={n} style={{ fontFamily: fontFamilyBody, fontSize: 15, fontWeight: n === active ? 700 : 500, color: n === active ? theme.forest : "rgba(28,42,34,0.55)" }}>{n}</div>
          ))}
        </div>
        <div style={{ padding: "10px 16px", borderRadius: 12, background: theme.forest, color: "#fff", fontFamily: fontFamilyBody, fontSize: 14, fontWeight: 700 }}>Masuk</div>
      </div>
      <div style={{ padding: 28, background: "linear-gradient(180deg,#F8F8F4 0%,#F3F5F1 100%)", height: "calc(100% - 72px)" }}>
        <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 18 }}>{title}</div>
        {children}
      </div>
    </UiCard>
  );
};

export const ProductCardMock: React.FC<{ name: string; store: string; price: string; delay?: number; accent?: string }> = ({ name, store, price, delay = 0, accent = "#E8EFE8" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 220, stiffness: 120 } });
  return (
    <div style={{ width: 240, borderRadius: 20, background: "#fff", border: "1px solid rgba(28,42,34,0.08)", overflow: "hidden", opacity: s, transform: `translateY(${interpolate(s, [0, 1], [20, 0])}px)` }}>
      <div style={{ height: 150, background: `linear-gradient(180deg, ${accent}, #F7F8F5)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 72, height: 72, borderRadius: 22, background: "rgba(31,92,58,0.10)", border: "1px solid rgba(31,92,58,0.10)" }} />
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ fontFamily: fontFamilyBody, fontSize: 12, color: theme.inkMuted, marginBottom: 6 }}>{store}</div>
        <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, lineHeight: 1.2, marginBottom: 10 }}>{name}</div>
        <div style={{ fontFamily: fontFamilyBody, fontSize: 18, fontWeight: 700, color: theme.forest }}>{price}</div>
      </div>
    </div>
  );
};

export const StatCard: React.FC<{ label: string; value: string; delay?: number }> = ({ label, value, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 110 } });
  return (
    <UiCard style={{ padding: 22, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [34, 0])}px)` }}>
      <div style={{ fontFamily: fontFamilyBody, fontSize: 14, color: theme.inkMuted, marginBottom: 10 }}>{label}</div>
      <div style={{ fontFamily: fontFamilyHeading, fontSize: 34, fontWeight: 800, color: theme.ink, letterSpacing: "-0.03em", opacity: interpolate(s,[0,0.4,1],[0,0.2,1]) }}>{value}</div>
    </UiCard>
  );
};

export const ClickCursor: React.FC<{ x: number; y: number; delay?: number; clickAt?: number }> = ({ x, y, delay = 0, clickAt = 30 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const appear = spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 140 } });
  const click = spring({ frame: frame - delay - clickAt, fps, config: { damping: 14, stiffness: 180, mass: 0.6 } });
  const ripple = interpolate(frame - delay - clickAt, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const scale = 1 - click * 0.18 + (frame > delay + clickAt + 8 ? (click * 0.12) : 0);
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: appear, transform: `scale(${scale})`, pointerEvents: "none" }}>
      <div style={{ width: 34, height: 34, borderRadius: 20, background: "rgba(31,92,58,0.12)", border: "2px solid rgba(31,92,58,0.55)", boxShadow: "0 6px 16px rgba(0,0,0,0.10)" }} />
      <div style={{ position: "absolute", left: 17, top: 17, width: 34, height: 34, marginLeft: -17, marginTop: -17, borderRadius: 99, border: "2px solid rgba(31,92,58,0.35)", opacity: (1 - ripple) * (frame > delay + clickAt ? 1 : 0), transform: `scale(${0.6 + ripple * 1.2})` }} />
    </div>
  );
};
