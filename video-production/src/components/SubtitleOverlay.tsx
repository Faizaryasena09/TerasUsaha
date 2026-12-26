import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import captions from "../data/captions.json";
import { fontFamilyBody } from "./ui";

type Cue = { start: number; end: number; text: string };

const KEYWORDS = [
  "TerasUsaha","TerasPay","TerasPlus","TerasGo","ArwestCode","produk lokal","pembeli","mitra","UMKM","QRIS","poin","chat internal","dasbor","promosi","analitik","langganan","checkout","keranjang","harga jelang tutup","top up","TerasAI","SMA IT Abu Bakar Boarding School Kulon Progo",
];

function highlight(text: string) {
  let parts: { text: string; hi: boolean }[] = [{ text, hi: false }];
  for (const kw of KEYWORDS) {
    const next: { text: string; hi: boolean }[] = [];
    for (const p of parts) {
      if (p.hi) { next.push(p); continue; }
      const lower = p.text.toLowerCase();
      const kwLower = kw.toLowerCase();
      let idx = 0;
      while (true) {
        const found = lower.indexOf(kwLower, idx);
        if (found === -1) { next.push({ text: p.text.slice(idx), hi: false }); break; }
        if (found > idx) next.push({ text: p.text.slice(idx, found), hi: false });
        next.push({ text: p.text.slice(found, found + kw.length), hi: true });
        idx = found + kw.length;
      }
    }
    parts = next.filter((p) => p.text.length > 0);
  }
  return parts;
}

export const SubtitleOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cue = (captions as Cue[]).find((c) => t >= c.start && t <= c.end);
  if (!cue) return null;

  const local = frame - cue.start * fps;
  const enter = spring({ frame: local, fps, config: { damping: 260, stiffness: 180, mass: 0.7 } });
  const exit = interpolate(t, [cue.end - 0.1, cue.end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const opacity = Math.min(enter, exit);
  const y = interpolate(enter, [0, 1], [10, 0]);
  const parts = highlight(cue.text);

  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute", left: 0, right: 0, bottom: 0, height: 280, opacity,
          background: "linear-gradient(180deg, rgba(10,18,14,0) 0%, rgba(10,18,14,0.22) 35%, rgba(10,18,14,0.58) 100%)",
        }}
      />
      <div style={{ marginBottom: 78, maxWidth: 980, padding: "0 24px", opacity, transform: `translateY(${y}px)`, display: "flex", justifyContent: "center" }}>
        <div
          style={{
            display: "inline-block",
            padding: "12px 24px",
            borderRadius: 14,
            background: "rgba(12, 24, 18, 0.46)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
            maxWidth: 920,
          }}
        >
          <div
            style={{
              fontFamily: fontFamilyBody,
              fontSize: 30,
              lineHeight: 1.35,
              textAlign: "center",
              color: "#F8F7F3",
              fontWeight: 500,
              letterSpacing: "-0.01em",
              textShadow: "0 1px 10px rgba(0,0,0,0.25)",
            }}
          >
            {parts.map((p, i) => (
              <span key={i} style={{ color: p.hi ? "#BFE8C9" : "#F8F7F3", fontWeight: p.hi ? 700 : 500 }}>
                {p.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
