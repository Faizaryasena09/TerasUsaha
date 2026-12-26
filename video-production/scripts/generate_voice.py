import json, asyncio, os, subprocess, edge_tts

VOICE = "id-ID-ArdiNeural"
RATE = "-2%"
PITCH = "+0Hz"

segments = [
    {"id": "s01", "text": "Perkenalkan, kami dari tim ArwestCode, SMA IT Abu Bakar Boarding School Kulon Progo, mempersembahkan sebuah platform digital untuk mendukung produk lokal."},
    {"id": "s02", "text": "TerasUsaha. Platform digital untuk menemukan produk lokal dan mengembangkan usaha. Melalui TerasUsaha, pembeli dan pelaku UMKM dipertemukan dalam satu ekosistem yang rapi, mudah digunakan, dan saling mendukung."},
    {"id": "s03", "text": "Banyak pelaku UMKM memiliki produk berkualitas, tetapi belum memiliki ruang digital yang memadai untuk menjangkau lebih banyak pembeli. Di sisi lain, pembeli juga membutuhkan cara yang mudah untuk menemukan produk lokal di sekitar mereka. TerasUsaha hadir sebagai jembatan. Cara daftarnya pun mudah. Pengguna bisa masuk sebagai pembeli, atau mendaftar sebagai mitra untuk mulai berjualan. Platform ini membantu menampilkan produk lokal, memudahkan proses pemesanan, dan mendukung pengelolaan usaha dalam satu tempat."},
    {"id": "s04", "text": "Di halaman utama, pengguna dapat langsung melihat kategori, produk unggulan, dan direktori toko. Saat masuk ke halaman jelajah, pengguna bisa mengetik nama produk, lalu memfilter kategori, harga, promo, ketersediaan, sampai urutan terdekat. Hasil pencarian langsung muncul sebagai kartu produk dengan foto, harga, dan nama toko. Pengguna juga dapat membuka halaman toko untuk melihat profil usaha, jam operasional, lokasi pada peta, dan daftar produk yang tersedia."},
    {"id": "s05", "text": "Sekarang kita masuk ke pengalaman pembeli. Dari halaman jelajah, pengguna mencari produk, memilih filter, lalu membuka produk yang diinginkan. Di halaman detail, terlihat foto, harga, stok, deskripsi, dan toko asal. Pembeli bisa menambah produk ke keranjang. Di keranjang, item tetap tertata, lalu pembeli lanjut ke checkout. Di checkout, pembeli memilih metode pembayaran. Bisa pakai TerasPay, atau transfer dan QRIS manual dengan unggah bukti pembayaran. Pembayaran TerasPay diproses langsung dan tercatat otomatis, sedangkan transfer atau QRIS dicek lewat bukti pembayaran agar transaksi tetap aman dan jelas. Pembeli juga bisa menukar poin sebagai potongan harga. Setelah pesanan dibuat, statusnya bisa dipantau di halaman Pesanan Saya, lengkap dengan rincian pesanan dan bukti pembayaran. Lalu di Dompet TerasPay, pengguna bisa melihat saldo, melakukan top up, dan melihat riwayat transaksi. Ada juga Poin dan Reward, chat internal dengan penjual, serta TerasAI untuk rekomendasi menu dan ide resep."},
    {"id": "s06", "text": "Selanjutnya, sisi mitra. Di dasbor mitra, pelaku usaha bisa melihat ringkasan penjualan, pesanan masuk, dan kondisi toko. Pada menu Produk, mitra dapat menambah, mengubah, menonaktifkan, atau menghapus produk, termasuk foto, harga, stok, kategori, dan deskripsi. Di menu Pesanan, mitra memverifikasi bukti pembayaran, memproses pesanan, menandai siap, menyelesaikan pesanan, atau menolak dengan alasan yang jelas. Di menu Toko, mitra mengatur profil usaha, alamat, lokasi peta, jam operasional harian, status buka atau tutup, serta informasi pembayaran. Mitra juga bisa mengaktifkan harga jelang tutup supaya produk tertentu didiskon sebelum toko tutup dan cepat habis. Untuk mitra TerasPlus atau TerasGo, toko bisa punya halaman sendiri dengan URL khusus, misalnya terasusaha.sensrvr.my.id/tokosaya. URL ini bisa diubah satu kali dalam sebulan. Mitra juga punya fitur Promosi, Analitik, serta langganan TerasPlus dan TerasGo untuk membuka fitur dan jangkauan lebih besar."},
    {"id": "s07", "text": "TerasUsaha juga dilengkapi panel admin untuk menjaga operasional platform tetap terkontrol. Admin dapat melihat ringkasan KPI, mengelola pengguna, memantau data mitra, produk, dan pesanan, serta menangani transaksi top up TerasPay dengan persetujuan atau penolakan. Admin juga dapat mengatur promosi atau banner, kategori produk, dan pengaturan sistem. Dengan alur yang terhubung dari katalog, pesanan, pembayaran, komunikasi, hingga pengelolaan platform, TerasUsaha membantu pembeli berbelanja lebih nyaman, membantu mitra mengelola usaha lebih rapi, dan membantu admin menjaga layanan tetap berjalan dengan baik."},
    {"id": "s08", "text": "TerasUsaha. Bersama mendukung produk lokal, bersama mengembangkan usaha. Sebuah karya dari ArwestCode. Girindhra Luhpari Abdullah, dan Faiz Resta Aryasena. SMA IT Abu Bakar Boarding School Kulon Progo."},
]

async def main():
    os.makedirs("assets/audio", exist_ok=True)
    meta = []
    for seg in segments:
        out = f"assets/audio/{seg['id']}.mp3"
        srt_path = f"assets/audio/{seg['id']}.srt"
        communicate = edge_tts.Communicate(seg["text"], VOICE, rate=RATE, pitch=PITCH)
        submaker = edge_tts.SubMaker()
        with open(out, "wb") as f:
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    submaker.feed(chunk)
        srt = submaker.get_srt()
        with open(srt_path, "w", encoding="utf-8") as f:
            f.write(srt)
        r = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",out], capture_output=True, text=True)
        dur = float(r.stdout.strip())
        meta.append({"id": seg["id"], "file": out, "srt": srt_path, "duration": dur, "text": seg["text"]})
        print(seg["id"], dur)
    with open("assets/audio/voice-meta.json","w",encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print("TOTAL", sum(m["duration"] for m in meta))

asyncio.run(main())
