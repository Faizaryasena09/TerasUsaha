import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, SectionTag, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { AppShell, UiCard, Pill } from "../components/mockui";
import { theme } from "../data/theme";

const Info: React.FC<{ title: string; desc: string; delay?: number }> = ({ title, desc, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 220, stiffness: 110 } });
  return (
    <div style={{ opacity: s, transform: `translateY(${interpolate(s, [0, 1], [14, 0])}px)` }}>
      <div style={{ fontFamily: fontFamilyHeading, fontSize: 30, fontWeight: 700, color: theme.ink, marginBottom: 10, lineHeight: 1.2 }}>{title}</div>
      <div style={{ fontFamily: fontFamilyBody, fontSize: 20, lineHeight: 1.7, color: theme.inkMuted, maxWidth: 320 }}>{desc}</div>
    </div>
  );
};

const Step: React.FC<{ label: string; active: boolean }> = ({ label, active }) => (
  <div style={{ padding: "13px 16px", borderRadius: 14, background: active ? "rgba(31,92,58,0.10)" : "rgba(28,42,34,0.03)", border: `1px solid ${active ? "rgba(31,92,58,0.24)" : "rgba(28,42,34,0.08)"}`, fontFamily: fontFamilyBody, fontSize: 16, color: active ? theme.forest : theme.ink, fontWeight: active ? 700 : 500 }}>{label}</div>
);

export const BuyerDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const out = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const head = spring({ frame: frame - 8, fps, config: { damping: 220, stiffness: 90 } });

  const steps = ["Jelajah produk", "Detail & keranjang", "Checkout", "Pesanan saya", "Dompet TerasPay", "Poin, chat, TerasAI"];
  const seg = Math.floor(durationInFrames / steps.length);
  const active = Math.min(steps.length - 1, Math.floor(frame / seg));

  const searchText = "nasi goreng".slice(0, Math.max(0, Math.floor((frame - 25) / 3)));
  const filterActive = frame > seg * 0.35 ? "Promo" : frame > seg * 0.2 ? "Harga" : "Kategori";
  const showAdded = frame > seg + seg * 0.55;
  const payMethod = frame > seg * 2 + seg * 0.45 ? "TerasPay" : "QRIS";
  const orderFocus = frame > seg * 3 + seg * 0.45 ? 1 : 0;
  const walletTopup = frame > seg * 4 + seg * 0.35;

  return (
    <AbsoluteFill style={{ opacity: out }}>
      <PremiumBackground variant="light">
        <div style={{ position: "absolute", left: 96, top: 84 }}>
          <SectionTag text="Pengalaman Pembeli" />
          <div style={{ marginTop: 18, fontFamily: fontFamilyHeading, fontSize: 52, fontWeight: 800, color: theme.ink, lineHeight: 1.08, letterSpacing: "-0.035em", opacity: head, transform: `translateY(${interpolate(head, [0, 1], [24, 0])}px)` }}>
            Belanja lokal,
            <br /><span style={{ color: theme.forest }}>dari cari sampai selesai.</span>
          </div>
        </div>

        <div style={{ position: "absolute", left: 96, top: 300, width: 300, display: "flex", flexDirection: "column", gap: 10 }}>
          {steps.map((s, i) => <Step key={s} label={s} active={i === active} />)}
        </div>

        <Sequence from={0} durationInFrames={seg}>
          <div style={{ position: "absolute", left: 96, top: 660 }}><Info title="Cari dan filter" desc="Ketik nama produk, lalu pilih filter kategori, harga, atau promo." delay={20} /></div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Jelajah Produk" active="Jelajah" delay={6}>
              <div style={{ display: "flex", gap: 12, marginBottom: 18, alignItems: "center" }}>
                <div style={{ flex: 1, height: 50, borderRadius: 14, background: "#fff", border: "1px solid rgba(28,42,34,0.08)", display: "flex", alignItems: "center", padding: "0 18px", fontFamily: fontFamilyBody, fontSize: 15, color: searchText ? theme.ink : "rgba(28,42,34,0.42)" }}>
                  {searchText || "Cari produk lokal..."}
                  <span style={{ marginLeft: 2, opacity: frame % 20 < 10 ? 1 : 0, color: theme.forest }}>|</span>
                </div>
                <Pill label="Kategori" tone={filterActive === "Kategori" ? "green" : "soft"} />
                <Pill label="Harga" tone={filterActive === "Harga" ? "green" : "soft"} />
                <Pill label="Promo" tone={filterActive === "Promo" ? "green" : "soft"} />
              </div>
              <div style={{ display: "flex", gap: 16 }}>
                {[['Nasi Goreng Kampung','Warung Bu Sari','Rp18.000'],['Ayam Bakar','Warung Bu Sari','Rp22.000'],['Kopi Susu','Kopi Teras','Rp15.000']].map((p,i)=> (
                  <UiCard key={p[0]} style={{width:250,padding:16, border: i===0 && frame > seg*0.55 ? "1px solid rgba(31,92,58,0.28)" : "1px solid rgba(28,42,34,0.08)"}}>
                    <div style={{height:130,borderRadius:14,background:i===1?"#F1ECE3":"#E8EFE8",marginBottom:12}}/>
                    <div style={{fontFamily:fontFamilyBody,fontSize:12,color:theme.inkMuted}}>{p[1]}</div>
                    <div style={{fontFamily:fontFamilyHeading,fontSize:19,fontWeight:700,color:theme.ink,margin:"6px 0"}}>{p[0]}</div>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                      <div style={{fontFamily:fontFamilyBody,fontSize:17,fontWeight:700,color:theme.forest}}>{p[2]}</div>
                      {i===0 && frame > seg*0.55 ? <div style={{fontFamily:fontFamilyBody,fontSize:12,color:theme.forest,fontWeight:700}}>Dipilih</div> : null}
                    </div>
                  </UiCard>
                ))}
              </div>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={seg} durationInFrames={seg}>
          <div style={{ position: "absolute", left: 96, top: 660 }}><Info title="Detail dan keranjang" desc="Buka produk, cek detailnya, lalu masukkan ke keranjang." delay={10} /></div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Detail Produk" active="Jelajah" delay={0}>
              <div style={{ display: "flex", gap: 20 }}>
                <UiCard style={{ width: 400, padding: 22 }}>
                  <div style={{ height: 260, borderRadius: 18, background: "linear-gradient(180deg,#E8EFE8,#F7F8F5)", marginBottom: 18 }} />
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 28, fontWeight: 800, color: theme.ink }}>Nasi Goreng Kampung</div>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 16, color: theme.inkMuted, marginTop: 8 }}>Warung Bu Sari · Stok tersedia</div>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 24, fontWeight: 800, color: theme.forest, marginTop: 12 }}>Rp18.000</div>
                </UiCard>
                <UiCard style={{ flex: 1, padding: 24 }}>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 22, fontWeight: 700, color: theme.ink, marginBottom: 14 }}>Keranjang</div>
                  {[['Nasi Goreng Kampung','2 x Rp18.000'],['Es Teh Manis','1 x Rp5.000']].map((r)=>(<div key={r[0]} style={{display:'flex',justifyContent:'space-between',padding:'14px 0',borderBottom:'1px solid rgba(28,42,34,0.08)',fontFamily:fontFamilyBody,fontSize:17,color:theme.ink}}><span>{r[0]}</span><span style={{color:theme.inkMuted}}>{r[1]}</span></div>))}
                  <div style={{ marginTop: 20, display:'flex', gap:10, alignItems:'center' }}>
                    <Pill label={showAdded ? "Ditambahkan" : "Tambah ke keranjang"} tone="green" />
                    <Pill label="Beli sekarang" tone="soft" />
                  </div>
                </UiCard>
              </div>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={seg * 2} durationInFrames={seg}>
          <div style={{ position: "absolute", left: 96, top: 660 }}><Info title="Checkout fleksibel" desc="Pilih TerasPay atau QRIS/transfer, lalu lihat ringkasannya." delay={10} /></div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Checkout" active="Pesanan" delay={0}>
              <div style={{ display: "flex", gap: 20 }}>
                <UiCard style={{ flex: 1, padding: 24 }}>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 22, fontWeight: 700, color: theme.ink, marginBottom: 16 }}>Metode pembayaran</div>
                  <div style={{ padding: 18, borderRadius: 16, background: payMethod === "TerasPay" ? "rgba(31,92,58,0.08)" : "#fff", border: `1px solid ${payMethod === "TerasPay" ? "rgba(31,92,58,0.22)" : "rgba(28,42,34,0.08)"}`, marginBottom: 12 }}>
                    <div style={{ fontFamily: fontFamilyBody, fontSize: 18, fontWeight: 700, color: payMethod === "TerasPay" ? theme.forest : theme.ink }}>TerasPay</div>
                    <div style={{ fontFamily: fontFamilyBody, fontSize: 15, color: theme.inkMuted, marginTop: 6 }}>Saldo cukup. Pesanan langsung diproses.</div>
                  </div>
                  <div style={{ padding: 18, borderRadius: 16, background: payMethod === "QRIS" ? "rgba(31,92,58,0.08)" : "#fff", border: `1px solid ${payMethod === "QRIS" ? "rgba(31,92,58,0.22)" : "rgba(28,42,34,0.08)"}` }}>
                    <div style={{ fontFamily: fontFamilyBody, fontSize: 18, fontWeight: 700, color: payMethod === "QRIS" ? theme.forest : theme.ink }}>Transfer / QRIS Manual</div>
                    <div style={{ fontFamily: fontFamilyBody, fontSize: 15, color: theme.inkMuted, marginTop: 6 }}>Transfer ke rekening/QRIS mitra, lalu unggah bukti.</div>
                  </div>
                  {payMethod === "QRIS" && (
                    <div style={{ marginTop: 12, padding: 14, borderRadius: 14, background: "rgba(28,42,34,0.03)", border: "1px dashed rgba(28,42,34,0.18)" }}>
                      <div style={{ fontFamily: fontFamilyBody, fontSize: 14, fontWeight: 700, color: theme.ink }}>Unggah bukti pembayaran</div>
                      <div style={{ fontFamily: fontFamilyBody, fontSize: 13, color: theme.inkMuted, marginTop: 4 }}>Bukti dicek mitra sebelum pesanan diproses.</div>
                    </div>
                  )}
                  <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Pill label="Tercatat otomatis" tone={payMethod === "TerasPay" ? "green" : "soft"} />
                    <Pill label="Verifikasi bukti" tone={payMethod === "QRIS" ? "amber" : "soft"} />
                    <Pill label="Tukar poin" tone="soft" />
                  </div>
                </UiCard>
                <UiCard style={{ width: 340, padding: 24 }}>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 22, fontWeight: 700, color: theme.ink, marginBottom: 16 }}>Ringkasan Pesanan</div>
                  {[['Subtotal (3 porsi)','Rp41.000'],['Diskon poin','-Rp1.000'],['Total Bayar','Rp40.000']].map((r,i)=>(<div key={r[0]} style={{display:'flex',justifyContent:'space-between',padding:'12px 0',borderBottom:i<2?'1px solid rgba(28,42,34,0.08)':'none',fontFamily:fontFamilyBody,fontSize:i===2?18:16,color:i===2?theme.ink:theme.inkMuted,fontWeight:i===2?800:500}}><span>{r[0]}</span><span style={{color:i===2?theme.forest:undefined}}>{r[1]}</span></div>))}
                  <div style={{ marginTop: 18, padding: '12px 14px', borderRadius: 14, background: 'rgba(31,92,58,0.08)', fontFamily: fontFamilyBody, fontSize: 14, color: theme.forest, fontWeight: 700, textAlign:'center' }}>{payMethod === 'TerasPay' ? 'Bayar dengan TerasPay' : 'Buat Pesanan & Bayar Transfer'}</div>
                </UiCard>
              </div>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={seg * 3} durationInFrames={seg}>
          <div style={{ position: "absolute", left: 96, top: 660 }}><Info title="Pesanan saya" desc="Pantau status pesanan, rincian, dan bukti pembayaran." delay={10} /></div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Pesanan Saya" active="Pesanan" delay={0}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {[['#TRS-2401','Warung Bu Sari','Diproses','amber'],['#TRS-2398','Kopi Teras','Selesai','green'],['#TRS-2395','Toko Segar','Menunggu verifikasi','amber']].map((r, i)=>{ const a=spring({frame: frame - seg*3 - 10 - i*10, fps, config:{damping:200,stiffness:120}}); return (<UiCard key={r[0]} style={{padding:20,display:'flex',justifyContent:'space-between',alignItems:'center', border: i===orderFocus ? "1px solid rgba(31,92,58,0.24)" : "1px solid rgba(28,42,34,0.08)", opacity:a, transform:`translateY(${interpolate(a,[0,1],[22,0])}px)`}}><div><div style={{fontFamily:fontFamilyHeading,fontSize:22,fontWeight:700,color:theme.ink}}>{r[0]}</div><div style={{fontFamily:fontFamilyBody,fontSize:16,color:theme.inkMuted,marginTop:6}}>{r[1]}{i===orderFocus ? ' · Lihat rincian & bukti' : ''}</div></div><Pill label={r[2]} tone={r[3] as any} /></UiCard>); })}
              </div>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={seg * 4} durationInFrames={seg}>
          <div style={{ position: "absolute", left: 96, top: 660 }}><Info title="Dompet TerasPay" desc="Cek saldo, isi TerasPay, dan lihat riwayat transaksi." delay={10} /></div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Dompet TerasPay" active="Dompet" delay={0}>
              <div style={{ display: "flex", gap: 20 }}>
                <UiCard style={{ width: 420, padding: 26, background: "linear-gradient(160deg,#1F5C3A,#2E7A52)", border: "none" }}>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 14, color: "rgba(255,255,255,0.72)", textTransform: "uppercase", letterSpacing: "0.14em" }}>Saldo TerasPay</div>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 48, fontWeight: 800, color: "#fff", marginTop: 14 }}>{walletTopup ? 'Rp175.000' : 'Rp125.000'}</div>
                  <div style={{ marginTop: 24, display: "inline-flex", padding: "10px 16px", borderRadius: 12, background: walletTopup ? "rgba(255,255,255,0.26)" : "rgba(255,255,255,0.14)", color: "#fff", fontFamily: fontFamilyBody, fontSize: 15, fontWeight: 600 }}>{walletTopup ? 'Top up berhasil' : 'Isi saldo'}</div>
                </UiCard>
                <UiCard style={{ flex: 1, padding: 22 }}>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 14 }}>Riwayat transaksi</div>
                  {[['Top up TerasPay','+Rp50.000'],['Bayar pesanan #TRS-2401','-Rp40.000'],['Refund pesanan','+Rp18.000']].map((r,i)=>(<div key={r[0]} style={{display:'flex',justifyContent:'space-between',padding:'13px 0',borderBottom:'1px solid rgba(28,42,34,0.08)',fontFamily:fontFamilyBody,fontSize:16,color:theme.ink, background: i===0 && frame > seg*4 + seg*0.4 ? 'rgba(31,92,58,0.03)' : 'transparent'}}><span>{r[0]}</span><span style={{color:i===0?'#2E7A52':theme.inkMuted,fontWeight:i===0?700:500}}>{r[1]}</span></div>))}
                </UiCard>
              </div>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={seg * 5} durationInFrames={durationInFrames - seg * 5}>
          <div style={{ position: "absolute", left: 96, top: 660 }}><Info title="Poin, chat, TerasAI" desc="Reward, chat internal, dan rekomendasi TerasAI." delay={10} /></div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Reward & Bantuan" active="Dompet" delay={0}>
              <div style={{ display: "flex", gap: 18 }}>
                <UiCard style={{ width: 300, padding: 22 }}>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 10 }}>Poin reward</div>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 42, fontWeight: 800, color: theme.forest }}>1.250</div>
                  <div style={{ fontFamily: fontFamilyBody, fontSize: 15, color: theme.inkMuted, marginTop: 10, lineHeight: 1.7 }}>300 poin = potongan Rp1.000.</div>
                </UiCard>
                <UiCard style={{ width: 320, padding: 22 }}>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 12 }}>Chat internal</div>
                  <div style={{ padding: 12, borderRadius: 14, background: "rgba(28,42,34,0.04)", fontFamily: fontFamilyBody, fontSize: 14, color: theme.inkMuted, lineHeight: 1.7, marginBottom: 10 }}>Apakah pesanan saya sudah siap?</div>
                  <div style={{ padding: 12, borderRadius: 14, background: "rgba(31,92,58,0.08)", fontFamily: fontFamilyBody, fontSize: 14, color: theme.ink, lineHeight: 1.7, opacity: frame > seg*5 + 30 ? 1 : 0.2 }}>Siap, Kak. Bisa diambil sebentar lagi.</div>
                </UiCard>
                <UiCard style={{ flex: 1, padding: 22 }}>
                  <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 12 }}>TerasAI</div>
                  <div style={{ padding: 14, borderRadius: 14, background: "rgba(31,92,58,0.06)", border: "1px solid rgba(31,92,58,0.10)", fontFamily: fontFamilyBody, fontSize: 15, color: theme.ink, lineHeight: 1.7 }}>Rekomendasi menu hari ini: Nasi Goreng Kampung, Es Teh Manis, dan Paket Sayur Segar.</div>
                </UiCard>
              </div>
            </AppShell>
          </div>
        </Sequence>
      </PremiumBackground>
    </AbsoluteFill>
  );
};
