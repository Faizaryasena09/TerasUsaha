import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, SectionTag, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { AppShell, ProductCardMock, Pill, UiCard } from "../components/mockui";
import { theme } from "../data/theme";

const Label: React.FC<{ title: string; desc: string; delay?: number }> = ({ title, desc, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 220, stiffness: 110 } });
  return (
    <div style={{ opacity: s, transform: `translateY(${interpolate(s, [0, 1], [14, 0])}px)` }}>
      <div style={{ fontFamily: fontFamilyHeading, fontSize: 24, fontWeight: 700, color: theme.ink, marginBottom: 6 }}>{title}</div>
      <div style={{ fontFamily: fontFamilyBody, fontSize: 18, lineHeight: 1.65, color: theme.inkMuted, maxWidth: 320 }}>{desc}</div>
    </div>
  );
};

export const ProductOverview: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const out = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const head = spring({ frame: frame - 8, fps, config: { damping: 220, stiffness: 90 } });

  const search = "kopi susu".slice(0, Math.max(0, Math.floor((frame - 620) / 3)));
  const activeFilter = frame > 860 ? "Promo" : frame > 760 ? "Harga" : frame > 660 ? "Kategori" : "";

  return (
    <AbsoluteFill style={{ opacity: out }}>
      <PremiumBackground variant="light">
        <div style={{ position: "absolute", left: 96, top: 92 }}>
          <SectionTag text="Gambaran Produk" />
          <div style={{ marginTop: 22, fontFamily: fontFamilyHeading, fontSize: 56, fontWeight: 800, color: theme.ink, lineHeight: 1.08, letterSpacing: "-0.035em", opacity: head, transform: `translateY(${interpolate(head, [0, 1], [24, 0])}px)` }}>
            Cari produk lokal
            <br /><span style={{ color: theme.forest }}>lebih cepat.</span>
          </div>
        </div>

        <Sequence from={0} durationInFrames={560}>
          <div style={{ position: "absolute", left: 96, top: 360, display: "flex", flexDirection: "column", gap: 28 }}>
            <Label title="Beranda" desc="Kategori, produk unggulan, dan toko tampil dalam satu tampilan." delay={30} />
            <Label title="Pencarian" desc="Cari berdasarkan nama, kategori, harga, promo, atau lokasi." delay={80} />
          </div>
          <div style={{ position: "absolute", right: 90, top: 170 }}>
            <AppShell title="Beranda" active="Beranda" delay={8}>
              <div style={{ display: "flex", gap: 12, marginBottom: 22 }}>
                {["Semua", "Makanan", "Minuman", "Snack", "Bahan Segar"].map((c, i) => <Pill key={c} label={c} tone={i === (frame > 260 ? 2 : 0) ? "green" : "soft"} />)}
              </div>
              <div style={{ display: "flex", gap: 18 }}>
                <ProductCardMock name="Nasi Goreng Kampung" store="Warung Bu Sari" price="Rp18.000" delay={25} />
                <ProductCardMock name="Kopi Susu Gula Aren" store="Kopi Teras" price="Rp15.000" delay={35} accent="#EEE8DD" />
                <ProductCardMock name="Roti Cokelat" store="Roti Pagi" price="Rp12.000" delay={45} accent="#F1EAE2" />
                <ProductCardMock name="Paket Sayur Segar" store="Toko Segar" price="Rp25.000" delay={55} accent="#E7F1E8" />
              </div>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={560} durationInFrames={568}>
          {(() => {
            const local = frame - 560;
            const showStore = local > 260;
            const cardsIn = spring({ frame: local - 10, fps, config: { damping: 200, stiffness: 100 } });
            const storeIn = spring({ frame: local - 270, fps, config: { damping: 200, stiffness: 100 } });
            return (
              <>
                <div style={{ position: "absolute", left: 96, top: 360, display: "flex", flexDirection: "column", gap: 28 }}>
                  <Label title="Jelajah dan filter" desc="Cari nama produk, kategori, harga, promo, sampai urutan." delay={10} />
                  <Label title="Halaman toko" desc="Lihat profil usaha, lokasi peta, jam operasional, dan daftar produk." delay={260} />
                </div>
                <div style={{ position: "absolute", right: 90, top: 170 }}>
                  <AppShell title={showStore ? "Halaman Toko" : "Jelajah Produk"} active="Jelajah" delay={0}>
                    <div style={{ display: "flex", gap: 14, marginBottom: 14 }}>
                      <div style={{ flex: 1, height: 52, borderRadius: 14, background: "#fff", border: "1px solid rgba(28,42,34,0.08)", display: "flex", alignItems: "center", padding: "0 18px", fontFamily: fontFamilyBody, fontSize: 16, color: search ? theme.ink : "rgba(28,42,34,0.42)" }}>
                        {search || "Cari produk lokal..."}
                        <span style={{ marginLeft: 2, opacity: frame % 20 < 10 ? 1 : 0, color: theme.forest }}>|</span>
                      </div>
                      <div style={{ width: 120, height: 52, borderRadius: 14, background: activeFilter === "Kategori" ? "rgba(31,92,58,0.08)" : "#fff", border: `1px solid ${activeFilter === "Kategori" ? "rgba(31,92,58,0.22)" : "rgba(28,42,34,0.08)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fontFamilyBody, fontSize: 15, color: activeFilter === "Kategori" ? theme.forest : theme.inkMuted, fontWeight: activeFilter === "Kategori" ? 700 : 500 }}>Kategori</div>
                      <div style={{ width: 120, height: 52, borderRadius: 14, background: activeFilter === "Harga" ? "rgba(31,92,58,0.08)" : "#fff", border: `1px solid ${activeFilter === "Harga" ? "rgba(31,92,58,0.22)" : "rgba(28,42,34,0.08)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fontFamilyBody, fontSize: 15, color: activeFilter === "Harga" ? theme.forest : theme.inkMuted, fontWeight: activeFilter === "Harga" ? 700 : 500 }}>Harga</div>
                      <div style={{ width: 120, height: 52, borderRadius: 14, background: activeFilter === "Promo" ? "rgba(31,92,58,0.08)" : "#fff", border: `1px solid ${activeFilter === "Promo" ? "rgba(31,92,58,0.22)" : "rgba(28,42,34,0.08)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fontFamilyBody, fontSize: 15, color: activeFilter === "Promo" ? theme.forest : theme.inkMuted, fontWeight: activeFilter === "Promo" ? 700 : 500 }}>Promo</div>
                    </div>
                    <div style={{ display:'flex', gap:8, marginBottom: 18, flexWrap:'wrap' }}>
                      <Pill label="Urutkan: Terdekat" tone="soft" />
                      <Pill label="Stok tersedia" tone="soft" />
                      <Pill label="Rentang harga" tone={activeFilter === 'Harga' ? 'green' : 'soft'} />
                    </div>
                    {!showStore ? (
                      <div style={{ display: "flex", gap: 18, opacity: cardsIn, transform: `translateY(${interpolate(cardsIn, [0,1],[24,0])}px)` }}>
                        <UiCard style={{ width: 300, padding: 18, border: "1px solid rgba(31,92,58,0.24)" }}>
                          <div style={{ height: 170, borderRadius: 16, background: "linear-gradient(180deg,#EEE8DD,#F8F6F1)", marginBottom: 14 }} />
                          <div style={{ fontFamily: fontFamilyBody, fontSize: 12, color: theme.inkMuted }}>Kopi Teras</div>
                          <div style={{ fontFamily: fontFamilyHeading, fontSize: 22, fontWeight: 800, color: theme.ink, margin: "6px 0 8px" }}>Kopi Susu Gula Aren</div>
                          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                            <div style={{ fontFamily: fontFamilyBody, fontSize: 20, fontWeight: 800, color: theme.forest }}>Rp15.000</div>
                            <Pill label="Stok tersedia" tone="green" />
                          </div>
                        </UiCard>
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
                          <UiCard style={{ padding: 20 }}>
                            <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 6 }}>Hasil pencarian</div>
                            <div style={{ fontFamily: fontFamilyBody, fontSize: 16, color: theme.inkMuted, lineHeight: 1.7 }}>Produk muncul sesuai kata kunci, kategori, harga, promo, dan lokasi.</div>
                            <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}><Pill label="Kopi susu" tone="green" /><Pill label="Harga jelas" tone="soft" /><Pill label="Terdekat" tone="soft" /></div>
                          </UiCard>
                          <UiCard style={{ padding: 20 }}>
                            <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 6 }}>Detail cepat</div>
                            <div style={{ fontFamily: fontFamilyBody, fontSize: 15, color: theme.inkMuted, lineHeight: 1.7 }}>Foto, harga, stok, dan toko asal langsung terlihat.</div>
                            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                              <Pill label="Tambah ke keranjang" tone="green" />
                              <Pill label="Chat penjual" tone="soft" />
                            </div>
                          </UiCard>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: 18, opacity: storeIn, transform: `translateY(${interpolate(storeIn,[0,1],[24,0])}px)` }}>
                        <UiCard style={{ width: 420, padding: 22, border: "1px solid rgba(31,92,58,0.18)" }}>
                          <div style={{ display:'flex', gap:14, alignItems:'center', marginBottom: 14 }}>
                            <div style={{ width:64, height:64, borderRadius:18, background:"linear-gradient(180deg,#EEE8DD,#F8F6F1)" }} />
                            <div>
                              <div style={{ fontFamily: fontFamilyHeading, fontSize: 24, fontWeight: 800, color: theme.ink }}>Kopi Teras</div>
                              <div style={{ fontFamily: fontFamilyBody, fontSize: 14, color: theme.inkMuted }}>Minuman kopi rumahan</div>
                            </div>
                          </div>
                          <div style={{ padding: 12, borderRadius: 12, background: "rgba(28,42,34,0.03)", marginBottom: 10, fontFamily: fontFamilyBody, fontSize: 14, color: theme.ink }}><b>Jam operasional:</b> Senin-Minggu 09.00 - 21.00</div>
                          <div style={{ padding: 12, borderRadius: 12, background: "rgba(28,42,34,0.03)", marginBottom: 10, fontFamily: fontFamilyBody, fontSize: 14, color: theme.ink }}><b>Lokasi:</b> Kulon Progo (lihat peta)</div>
                          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}><Pill label="Toko buka" tone="green" /><Pill label="Lihat peta" tone="soft" /><Pill label="Chat penjual" tone="soft" /></div>
                        </UiCard>
                        <UiCard style={{ flex: 1, padding: 20 }}>
                          <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 12 }}>Produk toko</div>
                          {[['Kopi Susu Gula Aren','Rp15.000'],['Americano','Rp12.000'],['Cokelat Es','Rp14.000']].map((p, i)=>(
                            <div key={p[0]} style={{ display:'flex', justifyContent:'space-between', padding:'12px 0', borderBottom:'1px solid rgba(28,42,34,0.08)', fontFamily:fontFamilyBody, fontSize:15, color:theme.ink, opacity: interpolate(storeIn,[0,1],[0.4,1]), transform:`translateY(${interpolate(storeIn,[0,1],[8-i*2,0])}px)` }}>
                              <span>{p[0]}</span><span style={{ color: theme.forest, fontWeight:700 }}>{p[1]}</span>
                            </div>
                          ))}
                        </UiCard>
                      </div>
                    )}
                  </AppShell>
                </div>
              </>
            );
          })()}
        </Sequence>
      </PremiumBackground>
    </AbsoluteFill>
  );
};
