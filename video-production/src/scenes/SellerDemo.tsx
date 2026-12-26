import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PremiumBackground, SectionTag, fontFamilyBody, fontFamilyHeading } from "../components/ui";
import { AppShell, UiCard, Pill, StatCard } from "../components/mockui";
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

export const SellerDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const out = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const head = spring({ frame: frame - 8, fps, config: { damping: 220, stiffness: 90 } });
  const steps = ["Dasbor mitra", "Kelola produk", "Pesanan masuk", "Toko & jam buka", "Promosi & analitik"];
  const seg = Math.floor(durationInFrames / steps.length);
  const active = Math.min(steps.length - 1, Math.floor(frame / seg));

  return (
    <AbsoluteFill style={{ opacity: out }}>
      <PremiumBackground variant="light">
        <div style={{ position: "absolute", left: 96, top: 84 }}>
          <SectionTag text="Pengalaman Mitra" />
          <div style={{ marginTop: 18, fontFamily: fontFamilyHeading, fontSize: 52, fontWeight: 800, color: theme.ink, lineHeight: 1.08, letterSpacing: "-0.035em", opacity: head, transform: `translateY(${interpolate(head, [0, 1], [24, 0])}px)` }}>
            Kelola usaha
            <br /><span style={{ color: theme.forest }}>lebih rapi setiap hari.</span>
          </div>
        </div>
        <div style={{ position: "absolute", left: 96, top: 310, width: 300, display: "flex", flexDirection: "column", gap: 10 }}>
          {steps.map((s, i) => <Step key={s} label={s} active={i === active} />)}
        </div>

        <Sequence from={0} durationInFrames={seg}>
          <div style={{ position: "absolute", left: 96, top: 650 }}><Info title="Dasbor mitra" desc="Pantau ringkasan penjualan, pesanan masuk, dan kondisi toko." delay={20} /></div>
          <div style={{ position: "absolute", right: 90, top: 150 }}>
            <AppShell title="Dasbor Mitra" active="Beranda" delay={6}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 20 }}>
                <StatCard label="Penjualan hari ini" value="Rp240.000" delay={20} />
                <StatCard label="Pesanan masuk" value="8" delay={28} />
                <StatCard label="Produk aktif" value="24" delay={36} />
              </div>
              <UiCard style={{ padding: 22 }}>
                <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 14 }}>Pesanan terbaru</div>
                {[['#TRS-2401','Menunggu verifikasi'],['#TRS-2400','Diproses'],['#TRS-2399','Selesai']].map((r)=>(<div key={r[0]} style={{display:'flex',justifyContent:'space-between',padding:'13px 0',borderBottom:'1px solid rgba(28,42,34,0.08)',fontFamily:fontFamilyBody,fontSize:16,color:theme.ink}}><span>{r[0]}</span><span style={{color:theme.inkMuted}}>{r[1]}</span></div>))}
              </UiCard>
            </AppShell>
          </div>
        </Sequence>

        <Sequence from={seg} durationInFrames={seg}>
          {(() => {
            const local = frame - seg;
            const selected = local > seg * 0.35 ? 0 : -1;
            const editing = local > seg * 0.55;
            return (
              <>
                <div style={{ position: "absolute", left: 96, top: 650 }}><Info title="Kelola produk" desc="Atur foto, harga, stok, kategori, dan deskripsi produk dengan mudah." delay={10} /></div>
                <div style={{ position: "absolute", right: 90, top: 150 }}>
                  <AppShell title="Kelola Produk" active="Jelajah" delay={0}>
                    <div style={{ display: "flex", gap: 18 }}>
                      <UiCard style={{ flex: 1, padding: 22 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                          <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink }}>Daftar produk</div>
                          <Pill label="+ Tambah produk" tone="green" />
                        </div>
                        {[['Nasi Goreng Kampung','Rp18.000','Stok 12','Aktif'],['Es Teh Manis','Rp5.000','Stok 30','Aktif'],['Paket Sayur Segar','Rp25.000','Stok 8','Aktif']].map((r, i)=>(<div key={r[0]} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 0',borderBottom:'1px solid rgba(28,42,34,0.08)', background: i===selected ? 'rgba(31,92,58,0.04)' : 'transparent', borderRadius: 8}}><div><div style={{fontFamily:fontFamilyBody,fontSize:17,color:theme.ink,fontWeight:600}}>{r[0]}</div><div style={{fontFamily:fontFamilyBody,fontSize:14,color:theme.inkMuted,marginTop:4}}>{r[1]} · {r[2]}</div></div><Pill label={editing && i===0 ? "Mengubah" : r[3]} tone={editing && i===0 ? "amber" : "green"} /></div>))}
                      </UiCard>
                      <UiCard style={{ width: 300, padding: 20 }}>
                        <div style={{ fontFamily: fontFamilyHeading, fontSize: 18, fontWeight: 700, color: theme.ink, marginBottom: 12 }}>Detail produk</div>
                        {["Foto produk", "Harga & stok", "Kategori", "Deskripsi"].map((f, i) => (
                          <div key={f} style={{ padding: "10px 12px", borderRadius: 10, marginBottom: 8, background: editing && i < 3 ? "rgba(31,92,58,0.06)" : "rgba(28,42,34,0.03)", fontFamily: fontFamilyBody, fontSize: 14, color: editing && i < 3 ? theme.forest : theme.inkMuted, fontWeight: editing && i < 3 ? 600 : 500 }}>{f}</div>
                        ))}
                      </UiCard>
                    </div>
                  </AppShell>
                </div>
              </>
            );
          })()}
        </Sequence>

        <Sequence from={seg * 2} durationInFrames={seg}>
          {(() => {
            const local = frame - seg * 2;
            const stage = local < seg * 0.28 ? 0 : local < seg * 0.55 ? 1 : local < seg * 0.78 ? 2 : 3;
            const firstStatus = stage === 0 ? 'Menunggu verifikasi' : stage === 1 ? 'Diproses' : stage === 2 ? 'Siap diambil' : 'Selesai';
            const firstTone: "amber"|"soft"|"green" = stage === 0 ? 'amber' : stage >= 3 ? 'green' : 'soft';
            return (
              <>
                <div style={{ position: "absolute", left: 96, top: 650 }}><Info title="Pesanan masuk" desc="Verifikasi bukti, proses pesanan, sampai selesai atau tolak dengan alasan." delay={10} /></div>
                <div style={{ position: "absolute", right: 90, top: 150 }}>
                  <AppShell title="Pesanan Mitra" active="Pesanan" delay={0}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                      {([
                        ['#TRS-2401','Transfer / QRIS', firstStatus, firstTone],
                        ['#TRS-2400','TerasPay','Diproses','soft'],
                        ['#TRS-2398','TerasPay', stage >= 3 ? 'Ditolak (stok habis)' : 'Selesai', stage >= 3 ? 'amber' : 'green'],
                      ] as [string,string,string,"amber"|"soft"|"green"][]).map((r, i)=>(
                        <UiCard key={r[0]} style={{padding:20,display:'flex',justifyContent:'space-between',alignItems:'center', border: i===0 ? '1px solid rgba(31,92,58,0.24)' : '1px solid rgba(28,42,34,0.08)'}}>
                          <div>
                            <div style={{fontFamily:fontFamilyHeading,fontSize:21,fontWeight:700,color:theme.ink}}>{r[0]}</div>
                            <div style={{fontFamily:fontFamilyBody,fontSize:15,color:theme.inkMuted,marginTop:6}}>{r[1]}</div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            {i===0 && stage===0 && <span style={{fontFamily:fontFamilyBody,fontSize:13,color:theme.forest,fontWeight:700}}>Cek bukti</span>}
                            <Pill label={r[2]} tone={r[3]} />
                          </div>
                        </UiCard>
                      ))}
                    </div>
                  </AppShell>
                </div>
              </>
            );
          })()}
        </Sequence>

        <Sequence from={seg * 3} durationInFrames={seg}>
          {(() => {
            const local = frame - seg * 3;
            const focus = local < seg * 0.30 ? 'jam' : local < seg * 0.58 ? 'status' : 'diskon';
            const isOpen = local > seg * 0.42;
            const discountOn = local > seg * 0.70;
            return (
              <>
                <div style={{ position: "absolute", left: 96, top: 640 }}><Info title="Toko dan jam buka" desc="Atur jam operasional harian, status buka/tutup, lalu aktifkan harga jelang tutup." delay={10} /></div>
                <div style={{ position: "absolute", right: 90, top: 150 }}>
                  <AppShell title="Pengaturan Toko" active="Toko" delay={0}>
                    <div style={{ display: "flex", gap: 18 }}>
                      <UiCard style={{ flex: 1, padding: 22, border: focus !== 'diskon' ? '1px solid rgba(31,92,58,0.20)' : '1px solid rgba(28,42,34,0.08)' }}>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom: 14 }}>
                          <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink }}>Status & jam operasional</div>
                          <span style={{ fontFamily: fontFamilyBody, fontSize: 13, color: focus==='jam' ? theme.forest : theme.inkMuted, fontWeight: 700 }}>{focus==='jam' ? 'Atur jadwal' : 'Tersimpan'}</span>
                        </div>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 14px', borderRadius:14, background: isOpen ? 'rgba(31,92,58,0.06)' : 'rgba(28,42,34,0.03)', border:`1px solid ${isOpen ? 'rgba(31,92,58,0.16)' : 'rgba(28,42,34,0.08)'}`, marginBottom: 14 }}>
                          <div>
                            <div style={{ fontFamily: fontFamilyBody, fontSize: 15, fontWeight: 700, color: theme.ink }}>Status toko</div>
                            <div style={{ fontFamily: fontFamilyBody, fontSize: 13, color: theme.inkMuted, marginTop: 4 }}>{isOpen ? 'Toko menerima pesanan' : 'Toko sedang tutup'}</div>
                          </div>
                          <div style={{ width: 54, height: 30, borderRadius: 999, background: isOpen ? theme.forest : '#CBD5D0', padding: 3, display:'flex', justifyContent: isOpen ? 'flex-end' : 'flex-start' }}>
                            <div style={{ width: 24, height: 24, borderRadius: 999, background: '#fff' }} />
                          </div>
                        </div>
                        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom: 12 }}>
                          <div style={{ padding:'10px 12px', borderRadius:12, border:`1px solid ${focus==='jam' ? 'rgba(31,92,58,0.22)' : 'rgba(28,42,34,0.08)'}`, background:'#fff' }}>
                            <div style={{ fontFamily:fontFamilyBody, fontSize:12, color:theme.inkMuted }}>Jam Buka</div>
                            <div style={{ fontFamily:fontFamilyBody, fontSize:18, fontWeight:700, color:theme.ink, marginTop:4 }}>08:00</div>
                          </div>
                          <div style={{ padding:'10px 12px', borderRadius:12, border:`1px solid ${focus==='jam' ? 'rgba(31,92,58,0.22)' : 'rgba(28,42,34,0.08)'}`, background:'#fff' }}>
                            <div style={{ fontFamily:fontFamilyBody, fontSize:12, color:theme.inkMuted }}>Jam Tutup</div>
                            <div style={{ fontFamily:fontFamilyBody, fontSize:18, fontWeight:700, color:theme.ink, marginTop:4 }}>20:00</div>
                          </div>
                        </div>
                        {[['Senin - Sabtu','Buka sesuai jam operasional', focus==='jam' && local < seg*0.18],['Minggu','Tutup', focus==='jam' && local >= seg*0.18]].map((r)=> (
                          <div key={String(r[0])} style={{display:'flex',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid rgba(28,42,34,0.08)',fontFamily:fontFamilyBody,fontSize:15,color:theme.ink, background: r[2] ? 'rgba(31,92,58,0.05)' : 'transparent', borderRadius: 8}}>
                            <span>{r[0]}</span><span style={{color: r[0]==='Minggu' ? '#B45309' : theme.inkMuted, fontWeight: r[2] ? 700 : 500}}>{r[1]}</span>
                          </div>
                        ))}
                        <div style={{ marginTop: 14, display:'flex', gap:10, flexWrap:'wrap' }}>
                          <Pill label="Alamat & peta" tone="soft" />
                          <Pill label="Info pembayaran" tone="soft" />
                        </div>
                      </UiCard>
                      <UiCard style={{ width: 360, padding: 22, border: focus === 'diskon' ? '1px solid rgba(212,162,74,0.35)' : '1px solid rgba(28,42,34,0.08)' }}>
                        <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 14 }}>Harga jelang tutup</div>
                        <div style={{ fontFamily: fontFamilyBody, fontSize: 15, lineHeight: 1.7, color: theme.inkMuted, marginBottom: 14 }}>Diskon otomatis sebelum jam tutup agar produk cepat habis.</div>
                        <div style={{ padding: 14, borderRadius: 14, background: discountOn ? "rgba(212,162,74,0.10)" : "rgba(31,92,58,0.04)", border: `1px solid ${discountOn ? 'rgba(212,162,74,0.25)' : 'rgba(31,92,58,0.10)'}`, marginBottom: 10 }}>
                          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                            <div style={{ fontFamily: fontFamilyBody, fontSize: 15, color: theme.ink }}>Nasi Goreng Kampung</div>
                            <span style={{ fontFamily: fontFamilyBody, fontSize: 12, color: discountOn ? '#B45309' : theme.inkMuted, fontWeight: 700 }}>{discountOn ? 'Aktif' : 'Siap'}</span>
                          </div>
                          <div style={{ marginTop: 8, display:'flex', alignItems:'center', gap: 10 }}>
                            <span style={{ fontFamily: fontFamilyBody, fontSize: 14, color: discountOn ? '#8B7E72' : theme.inkMuted, textDecoration: discountOn ? 'line-through' : 'none' }}>Rp18.000</span>
                            {discountOn ? <span style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 800, color: '#B45309' }}>Rp14.000</span> : <span style={{ fontFamily: fontFamilyBody, fontSize: 14, color: theme.inkMuted }}>Harga normal</span>}
                          </div>
                          {discountOn && <div style={{ marginTop: 6, fontFamily: fontFamilyBody, fontSize: 12, color: '#B45309', fontWeight: 700 }}>Hemat Rp4.000</div>}
                        </div>
                        <Pill label={discountOn ? "Diskon aktif 19.00 - 20.00" : "Aktifkan diskon jelang tutup"} tone={discountOn ? "amber" : "soft"} />
                        <div style={{ marginTop: 12, fontFamily: fontFamilyBody, fontSize: 13, color: theme.inkMuted, lineHeight: 1.7 }}>{discountOn ? 'Harga normal dicoret, harga promo tampil otomatis sebelum tutup.' : 'Atur waktu diskon sebelum jam tutup.'}</div>
                      </UiCard>
                    </div>
                  </AppShell>
                </div>
              </>
            );
          })()}
        </Sequence>

        <Sequence from={seg * 4} durationInFrames={durationInFrames - seg * 4}>
          {(() => {
            const local = frame - seg * 4;
            const mode = local < seg * 0.35 ? 'promo' : local < seg * 0.7 ? 'analitik' : 'paket';
            return (
              <>
                <div style={{ position: "absolute", left: 96, top: 650 }}><Info title="Promosi, analitik, URL toko" desc="Promosi, analitik, dan halaman toko sendiri untuk TerasPlus/TerasGo." delay={10} /></div>
                <div style={{ position: "absolute", right: 90, top: 150 }}>
                  <AppShell title={mode === 'paket' ? 'Langganan & URL Toko' : (mode === 'promo' ? 'Promosi Produk' : 'Analitik Penjualan')} active="Beranda" delay={0}>
                    <div style={{ display: "flex", gap: 18 }}>
                      <UiCard style={{ flex: 1, padding: 22, border: mode !== 'paket' ? '1px solid rgba(31,92,58,0.20)' : '1px solid rgba(28,42,34,0.08)' }}>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom: 16 }}>
                          <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink }}>{mode === 'promo' ? 'Promosi produk' : mode === 'analitik' ? 'Performa penjualan' : 'Halaman toko sendiri'}</div>
                          <Pill label={mode === 'analitik' ? 'Ekspor data' : mode === 'promo' ? 'Produk ditampilkan' : 'URL khusus'} tone={mode === 'promo' ? 'amber' : 'green'} />
                        </div>
                        {mode === 'promo' ? (
                          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                            {[['Nasi Goreng Kampung','Ditampilkan di beranda'],['Kopi Susu Gula Aren','Banner promo aktif']].map((r,i)=>{ const a=spring({frame: local - 10 - i*10, fps, config:{damping:200,stiffness:120}}); return (
                              <div key={r[0]} style={{ padding:14, borderRadius:14, background: i===0 ? 'rgba(212,162,74,0.10)' : 'rgba(28,42,34,0.03)', border: `1px solid ${i===0 ? 'rgba(212,162,74,0.24)' : 'rgba(28,42,34,0.08)'}`, opacity:a, transform:`translateY(${interpolate(a,[0,1],[16,0])}px)` }}>
                                <div style={{ fontFamily: fontFamilyBody, fontSize: 16, fontWeight: 700, color: theme.ink }}>{r[0]}</div>
                                <div style={{ fontFamily: fontFamilyBody, fontSize: 14, color: theme.inkMuted, marginTop: 4 }}>{r[1]}</div>
                              </div>
                            );})}
                          </div>
                        ) : mode === 'analitik' ? (
                          <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 220 }}>
                            {[40,65,52,90,74,110,96].map((h,i)=>{ const grow=spring({frame: local - 10 - i*4, fps, config:{damping:200,stiffness:120}}); return (<div key={i} style={{flex:1,height:h*1.7*grow,borderRadius:10,background:i===5?theme.forest:"rgba(31,92,58,0.18)"}} />);})}
                          </div>
                        ) : (
                          <div>
                            <div style={{ padding: 16, borderRadius: 14, background: 'rgba(31,92,58,0.05)', border: '1px solid rgba(31,92,58,0.14)', marginBottom: 14 }}>
                              <div style={{ fontFamily: fontFamilyBody, fontSize: 13, color: theme.inkMuted, marginBottom: 6 }}>URL toko khusus</div>
                              <div style={{ fontFamily: fontFamilyHeading, fontSize: 24, fontWeight: 800, color: theme.forest }}>terasusaha.sensrvr.my.id/tokosaya</div>
                            </div>
                            <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                              <Pill label="Khusus TerasPlus/TerasGo" tone="green" />
                              <Pill label="Bisa diubah 1x sebulan" tone="amber" />
                            </div>
                          </div>
                        )}
                      </UiCard>
                      <UiCard style={{ width: 340, padding: 22, border: mode === 'paket' ? '1px solid rgba(31,92,58,0.20)' : '1px solid rgba(28,42,34,0.08)' }}>
                        <div style={{ fontFamily: fontFamilyHeading, fontSize: 20, fontWeight: 700, color: theme.ink, marginBottom: 14 }}>Paket mitra</div>
                        <div style={{ padding: 16, borderRadius: 16, background: mode==='paket' ? "rgba(31,92,58,0.08)" : "rgba(31,92,58,0.04)", border: "1px solid rgba(31,92,58,0.14)", marginBottom: 12 }}>
                          <div style={{ fontFamily: fontFamilyBody, fontSize: 17, fontWeight: 700, color: theme.forest }}>TerasPlus</div>
                          <div style={{ fontFamily: fontFamilyBody, fontSize: 14, color: theme.inkMuted, marginTop: 4 }}>Promosi, fitur tambahan, URL toko.</div>
                        </div>
                        <div style={{ padding: 16, borderRadius: 16, background: mode==='paket' ? "rgba(31,92,58,0.04)" : "#fff", border: "1px solid rgba(28,42,34,0.08)" }}>
                          <div style={{ fontFamily: fontFamilyBody, fontSize: 17, fontWeight: 700, color: theme.ink }}>TerasGo</div>
                          <div style={{ fontFamily: fontFamilyBody, fontSize: 14, color: theme.inkMuted, marginTop: 4 }}>Jangkauan lebih besar + URL toko.</div>
                        </div>
                      </UiCard>
                    </div>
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
