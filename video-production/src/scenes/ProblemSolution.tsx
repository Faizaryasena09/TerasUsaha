import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, SectionTag, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { UiCard } from "../components/mockui";
import { theme } from "../data/theme";

const points = [
  "Produk lokal perlu ruang digital yang rapi.",
  "Pembeli butuh cara mudah menemukan produk sekitar.",
  "Mitra butuh alur pengelolaan usaha yang sederhana.",
];

export const ProblemSolution: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const out = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const head = spring({ frame: frame - 10, fps, config: { damping: 220, stiffness: 90 } });

  return (
    <AbsoluteFill style={{ opacity: out }}>
      <PremiumBackground variant="light">
        <div style={{ position: "absolute", left: 120, top: 120, width: 700 }}>
          <SectionTag text="Kenapa TerasUsaha" />
          <div style={{ marginTop: 28, fontFamily: fontFamilyHeading, fontSize: 64, fontWeight: 800, color: theme.ink, lineHeight: 1.08, letterSpacing: "-0.035em", opacity: head, transform: `translateY(${interpolate(head, [0, 1], [28, 0])}px)` }}>
            Satu tempat untuk
            <br /><span style={{ color: theme.forest }}>tumbuh bersama.</span>
          </div>

          <div style={{ marginTop: 46, display: "flex", flexDirection: "column", gap: 22 }}>
            {points.map((p, i) => {
              const s = spring({ frame: frame - 55 - i * 16, fps, config: { damping: 220, stiffness: 110 } });
              return (
                <div key={i} style={{ display: "flex", gap: 18, alignItems: "flex-start", opacity: s, transform: `translateY(${interpolate(s, [0, 1], [18, 0])}px)` }}>
                  <div style={{ width: 28, height: 28, borderRadius: 999, border: "1px solid rgba(31,92,58,0.25)", display: "flex", alignItems: "center", justifyContent: "center", marginTop: 2, flexShrink: 0 }}>
                    <div style={{ width: 6, height: 6, borderRadius: 99, background: theme.forest }} />
                  </div>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 24, lineHeight: 1.65, color: theme.inkMuted, maxWidth: 560 }}>{p}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ position: "absolute", right: 120, top: 210, width: 700 }}>
          <UiCard style={{ padding: 30 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
              <div style={{ flex: 1, padding: 24, borderRadius: 18, background: "rgba(28,42,34,0.03)", border: "1px solid rgba(28,42,34,0.06)" }}>
                <div style={{ fontFamily: fontFamilyHeading, fontSize: 22, fontWeight: 700, color: theme.ink, marginBottom: 8 }}>Pembeli</div>
                <div style={{ fontFamily: fontFamilyBody, fontSize: 16, lineHeight: 1.7, color: theme.inkMuted }}>Mencari produk lokal dengan mudah.</div>
              </div>
              <div style={{ width: 120, height: 120, borderRadius: 60, background: "rgba(31,92,58,0.08)", border: "1px solid rgba(31,92,58,0.16)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <div style={{ fontFamily: fontFamilyHeading, fontSize: 18, fontWeight: 800, color: theme.forest, textAlign: "center", lineHeight: 1.2 }}>Teras<br/>Usaha</div>
              </div>
              <div style={{ flex: 1, padding: 24, borderRadius: 18, background: "rgba(28,42,34,0.03)", border: "1px solid rgba(28,42,34,0.06)" }}>
                <div style={{ fontFamily: fontFamilyHeading, fontSize: 22, fontWeight: 700, color: theme.ink, marginBottom: 8 }}>Mitra UMKM</div>
                <div style={{ fontFamily: fontFamilyBody, fontSize: 16, lineHeight: 1.7, color: theme.inkMuted }}>Mengelola produk, pesanan, dan toko.</div>
              </div>
            </div>
            <div style={{ marginTop: 24, padding: 20, borderRadius: 16, background: theme.forest, color: "#fff", fontFamily: fontFamilyBody, fontSize: 18, lineHeight: 1.7 }}>
              TerasUsaha menghubungkan pembeli dan mitra dalam satu alur yang rapi.
            </div>
            <div style={{ marginTop: 16, display: 'flex', gap: 12 }}>
              {(() => { const a = spring({ frame: frame - 120, fps, config: { damping: 200, stiffness: 110 } }); return (
                <div style={{ flex:1, padding: 16, borderRadius: 14, background: 'rgba(31,92,58,0.06)', border:'1px solid rgba(31,92,58,0.14)', opacity:a, transform:`translateY(${interpolate(a,[0,1],[20,0])}px)` }}>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 13, color: theme.inkMuted, marginBottom: 4 }}>Daftar mudah</div>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink }}>Masuk sebagai Pembeli</div>
                </div>
              ); })()}
              {(() => { const a = spring({ frame: frame - 135, fps, config: { damping: 200, stiffness: 110 } }); return (
                <div style={{ flex:1, padding: 16, borderRadius: 14, background: 'rgba(212,162,74,0.08)', border:'1px solid rgba(212,162,74,0.18)', opacity:a, transform:`translateY(${interpolate(a,[0,1],[20,0])}px)` }}>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 13, color: '#9A6A12', marginBottom: 4 }}>Daftar mudah</div>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink }}>Daftar sebagai Mitra</div>
                </div>
              ); })()}
            </div>
          </UiCard>
        </div>
      </PremiumBackground>
    </AbsoluteFill>
  );
};
