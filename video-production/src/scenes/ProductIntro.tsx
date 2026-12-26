import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, SectionTag, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { AppShell, ProductCardMock, Pill } from "../components/mockui";
import { theme } from "../data/theme";

export const ProductIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const title = spring({ frame: frame - 18, fps, config: { damping: 220, stiffness: 90, mass: 1 } });
  const sub = spring({ frame: frame - 45, fps, config: { damping: 220, stiffness: 100 } });
  const out = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity: out }}>
      <PremiumBackground variant="light">
        <div style={{ position: "absolute", left: 110, top: 170, width: 560 }}>
          <SectionTag text="Platform Digital UMKM" />
          <div style={{ marginTop: 30, overflow: "hidden" }}>
            <div style={{ fontFamily: fontFamilyHeading, fontSize: 108, fontWeight: 800, lineHeight: 0.95, letterSpacing: "-0.045em", color: theme.ink, opacity: title, transform: `translateY(${interpolate(title, [0, 1], [70, 0])}px)` }}>
              Teras
              <span style={{ color: theme.forest }}>Usaha</span>
            </div>
          </div>
          <div style={{ marginTop: 34, fontFamily: fontFamilyBody, fontSize: 30, lineHeight: 1.65, color: theme.inkMuted, maxWidth: 520, opacity: sub, transform: `translateY(${interpolate(sub, [0, 1], [20, 0])}px)` }}>
            Tempat produk lokal ditemukan, dikelola, dan dikembangkan dalam satu platform.
          </div>
        </div>

        <div style={{ position: "absolute", right: 80, top: 160 }}>
          <AppShell title="Beranda" active="Beranda" delay={10}>
            <div style={{ display: "flex", gap: 12, marginBottom: 22 }}>
              {["Makanan", "Minuman", "Snack", "Bahan Segar"].map((c, i) => <Pill key={c} label={c} tone={i === 0 ? "green" : "soft"} />)}
            </div>
            <div style={{ display: "flex", gap: 18 }}>
              <ProductCardMock name="Nasi Goreng Kampung" store="Warung Bu Sari" price="Rp18.000" delay={28} />
              <ProductCardMock name="Kopi Susu Gula Aren" store="Kopi Teras" price="Rp15.000" delay={38} accent="#EEE8DD" />
              <ProductCardMock name="Paket Sayur Segar" store="Toko Segar" price="Rp25.000" delay={48} accent="#E7F1E8" />
            </div>
          </AppShell>
        </div>
      </PremiumBackground>
    </AbsoluteFill>
  );
};
