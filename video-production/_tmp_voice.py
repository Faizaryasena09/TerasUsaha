import asyncio, os, subprocess, edge_tts, json
VOICE='id-ID-ArdiNeural'
RATE='-2%'
PITCH='+0Hz'
segments = {
 's05': "Sekarang kita masuk ke pengalaman pembeli. Dari halaman jelajah, pengguna bisa mencari produk, memfilter kategori, harga, promo, sampai mengurutkan produk terdekat. Saat produk dipilih, halaman detail menampilkan foto, harga, stok, deskripsi, dan nama toko. Pembeli bisa menambah produk ke keranjang atau langsung membeli. Di keranjang, item dari beberapa toko tetap tertata, lalu pembeli lanjut ke checkout. Di checkout, pembeli bisa memilih bayar dengan TerasPay, atau transfer dan QRIS manual dengan unggah bukti pembayaran. Pembayaran TerasPay diproses langsung dan tercatat otomatis, sedangkan transfer atau QRIS dicek lewat bukti pembayaran agar transaksi tetap aman dan jelas. Pembeli juga bisa menukar poin sebagai potongan harga. Setelah pesanan dibuat, statusnya bisa dipantau di halaman Pesanan Saya, lengkap dengan rincian pesanan dan bukti pembayaran. Ada juga halaman Dompet untuk melihat saldo TerasPay, melakukan top up, dan melihat riwayat transaksi. Lalu ada halaman Poin dan Reward, halaman profil, serta fitur chat internal untuk berkomunikasi langsung dengan penjual. TerasUsaha juga menyediakan TerasAI untuk membantu rekomendasi menu dan ide resep.",
 's06': "Selanjutnya, sisi mitra. Di dasbor mitra, pelaku usaha bisa melihat ringkasan penjualan, pesanan masuk, dan kondisi toko. Pada menu Produk, mitra dapat menambah, mengubah, menonaktifkan, atau menghapus produk, termasuk mengatur foto, harga, stok, kategori, dan deskripsi. Di menu Pesanan, mitra memverifikasi bukti pembayaran, memproses pesanan, menandai siap, menyelesaikan pesanan, atau menolak dengan alasan yang jelas. Di menu Toko, mitra mengatur profil usaha, alamat, lokasi peta, jam operasional harian, status buka atau tutup, serta informasi pembayaran. Mitra juga bisa mengaktifkan harga jelang tutup supaya produk tertentu bisa didiskon sebelum toko tutup dan tidak terbuang. Mitra juga punya fitur Promosi untuk menampilkan produk, Analitik untuk melihat performa penjualan dan mengekspor data, serta Langganan TerasPlus dan TerasGo untuk membuka fitur dan jangkauan yang lebih besar. Semua ini membantu mitra mengelola usaha dari satu tempat.",
}
async def main():
    meta=json.load(open('assets/audio/voice-meta.json',encoding='utf-8'))
    by={m['id']:m for m in meta}
    for sid,text in segments.items():
        out=f'assets/audio/{sid}.mp3'
        communicate=edge_tts.Communicate(text,VOICE,rate=RATE,pitch=PITCH)
        submaker=edge_tts.SubMaker()
        with open(out,'wb') as f:
            async for chunk in communicate.stream():
                if chunk['type']=='audio': f.write(chunk['data'])
                elif chunk['type']=='WordBoundary': submaker.feed(chunk)
        open(f'assets/audio/{sid}.srt','w',encoding='utf-8').write(submaker.get_srt())
        r=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',out],capture_output=True,text=True)
        dur=float(r.stdout.strip())
        by[sid]['duration']=dur
        by[sid]['text']=text
        print(sid,dur)
    meta=[by[k] for k in ['s01','s02','s03','s04','s05','s06','s07','s08']]
    open('assets/audio/voice-meta.json','w',encoding='utf-8').write(json.dumps(meta,ensure_ascii=False,indent=2))
    print('TOTAL',sum(m['duration'] for m in meta))
asyncio.run(main())
