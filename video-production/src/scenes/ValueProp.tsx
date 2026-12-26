import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, SectionTag, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { AppShell, UiCard, Pill, StatCard } from "../components/mockui";
import { theme } from "../data/theme";

export const ValueProp: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const out = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const head = spring({ frame: frame - 8, fps, config: { damping: 220, stiffness: 90 } });
  const mid = Math.floor(durationInFrames * 0.52);

  return (
    <AbsoluteFill style={{ opacity: out }}>
      <PremiumBackground variant="light">
        <div style={{ position: "absolute", left: 96, top: 88 }}>
          <SectionTag text="Admin & Ekosistem" />
          <div style={{ marginTop: 18, fontFamily: fontFamilyHeading, fontSize: 52, fontWeight: 800, color: theme.ink, lineHeight: 1.08, letterSpacing: "-0.035em", opacity: head, transform: `translateY(${interpolate(head, [0, 1], [24, 0])}px)` }}>
            Kontrol penuh,
            <br /><span style={{ color: theme.forest }}>operasional tetap aman.</span>
          </div>
        </div>

        <Sequence from={0} durationInFrames={mid}>
          <div style={{ position: "absolute", left: 96, top: 340, width: 330 }}>
            <div style={{ fontFamily: fontFamilyBody, fontSize: 20, lineHeight: 1.75, color: theme.inkMuted }}>
              Admin memantau KPI, pengguna, mitra, produk, pesanan, transaksi TerasPay, promosi, kategori, dan pengaturan sistem.
            </div>
            <div style={{ marginTop: 24, display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Pill label="Top up TerasPay" tone={frame > 120 ? "green" : "soft"} />
              <Pill label="Verifikasi transaksi" tone={frame > 180 ? "amber" : "soft"} />
              <Pill label="Pengaturan sistem" tone={frame > 240 ? "green" : "soft"} />
            </div>
          </div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Dashboard Admin" active="Beranda" delay={6}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 18 }}>
                <StatCard label="Pengguna" value="128" delay={16} />
                <StatCard label="Mitra" value="24" delay={22} />
                <StatCard label="Pesanan" value="312" delay={28} />
                <StatCard label="Top up pending" value="5" delay={34} />
              </div>
              <UiCard style={{ padding: 22 }}>
                <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 14 }}>Menu admin</div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {["Pengguna","Mitra","Produk","Pesanan","Transaksi","Promosi","Kategori","Pengaturan"].map((x)=>(<Pill key={x} label={x} tone="soft" />))}
                </div>
              </UiCard>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={mid} durationInFrames={durationInFrames - mid}>
          <div style={{ position: "absolute", left: 96, top: 320, width: 430 }}>
            {[
              "Katalog dan pesanan terhubung rapi.",
              "TerasPay dan QRIS tercatat jelas.",
              "Chat, reward, dan promo mendukung transaksi.",
              "Admin menjaga operasional tetap terkendali.",
            ].map((t, i) => {
              const s = spring({ frame: frame - mid - 20 - i * 10, fps, config: { damping: 220, stiffness: 110 } });
              return (
                <div key={t} style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 18, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [14, 0])}px)` }}>
                  <div style={{ width: 8, height: 8, borderRadius: 99, background: theme.forest, marginTop: 10, flexShrink: 0 }} />
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 22, lineHeight: 1.7, color: theme.inkMuted }}>{t}</div>
                </div>
              );
            })}
          </div>
          <div style={{ position: "absolute", right: 120, top: 260, width: 560 }}>
            <UiCard style={{ padding: 28 }}>
              <div style={{ fontFamily: fontFamilyHeading, fontSize: 24, fontWeight: 800, color: theme.ink, marginBottom: 18 }}>Alur aman dan terhubung</div>
              {["Pilih produk","Checkout TerasPay / QRIS","Verifikasi & status pesanan","Selesai dan tercatat"].map((t,i)=>(
                <div key={t} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 0", borderBottom: i < 3 ? "1px solid rgba(28,42,34,0.08)" : "none" }}>
                  <div style={{ width: 28, height: 28, borderRadius: 8, background: "rgba(31,92,58,0.08)", color: theme.forest, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fontFamilyBody, fontSize: 13, fontWeight: 700 }}>{i+1}</div>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 18, color: theme.ink }}>{t}</div>
                </div>
              ))}
            </UiCard>
          </div>
        </Sequence>
      </PremiumBackground>
    </AbsoluteFill>
  );
};
