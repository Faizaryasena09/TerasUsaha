import json, os, re

timeline=json.load(open('assets/audio/timeline-computed.json',encoding='utf-8'))
scene_map={s['id']:s for s in timeline['scenes']}
fps=30

scripts = {
  "s01": "Perkenalkan, kami dari tim ArwestCode, SMA IT Abu Bakar Boarding School Kulon Progo, mempersembahkan sebuah platform digital untuk mendukung produk lokal.",
  "s02": "TerasUsaha. Platform digital untuk menemukan produk lokal dan mengembangkan usaha. Melalui TerasUsaha, pembeli dan pelaku UMKM dipertemukan dalam satu ekosistem yang rapi, mudah digunakan, dan saling mendukung.",
  "s03": "Banyak pelaku UMKM memiliki produk berkualitas, tetapi belum memiliki ruang digital yang memadai untuk menjangkau lebih banyak pembeli. Di sisi lain, pembeli juga membutuhkan cara yang mudah untuk menemukan produk lokal di sekitar mereka. TerasUsaha hadir sebagai jembatan. Cara daftarnya pun mudah. Pengguna bisa masuk sebagai pembeli, atau mendaftar sebagai mitra untuk mulai berjualan. Platform ini membantu menampilkan produk lokal, memudahkan proses pemesanan, dan mendukung pengelolaan usaha dalam satu tempat.",
  "s04": "Di halaman utama, pengguna dapat langsung melihat kategori, produk unggulan, dan direktori toko. Saat masuk ke halaman jelajah, pengguna bisa mengetik nama produk, lalu memfilter kategori, harga, promo, ketersediaan, sampai urutan terdekat. Hasil pencarian langsung muncul sebagai kartu produk dengan foto, harga, dan nama toko. Pengguna juga dapat membuka halaman toko untuk melihat profil usaha, jam operasional, lokasi pada peta, dan daftar produk yang tersedia.",
  "s05": "Sekarang kita masuk ke pengalaman pembeli. Dari halaman jelajah, pengguna mencari produk, memilih filter, lalu membuka produk yang diinginkan. Di halaman detail, terlihat foto, harga, stok, deskripsi, dan toko asal. Pembeli bisa menambah produk ke keranjang. Di keranjang, item tetap tertata, lalu pembeli lanjut ke checkout. Di checkout, pembeli memilih metode pembayaran. Bisa pakai TerasPay, atau transfer dan QRIS manual dengan unggah bukti pembayaran. Pembayaran TerasPay diproses langsung dan tercatat otomatis, sedangkan transfer atau QRIS dicek lewat bukti pembayaran agar transaksi tetap aman dan jelas. Pembeli juga bisa menukar poin sebagai potongan harga. Setelah pesanan dibuat, statusnya bisa dipantau di halaman Pesanan Saya, lengkap dengan rincian pesanan dan bukti pembayaran. Lalu di Dompet TerasPay, pengguna bisa melihat saldo, melakukan top up, dan melihat riwayat transaksi. Ada juga Poin dan Reward, chat internal dengan penjual, serta TerasAI untuk rekomendasi menu dan ide resep.",
  "s06": "Selanjutnya, sisi mitra. Di dasbor mitra, pelaku usaha bisa melihat ringkasan penjualan, pesanan masuk, dan kondisi toko. Pada menu Produk, mitra dapat menambah, mengubah, menonaktifkan, atau menghapus produk, termasuk foto, harga, stok, kategori, dan deskripsi. Di menu Pesanan, mitra memverifikasi bukti pembayaran, memproses pesanan, menandai siap, menyelesaikan pesanan, atau menolak dengan alasan yang jelas. Di menu Toko, mitra mengatur profil usaha, alamat, lokasi peta, jam operasional harian, status buka atau tutup, serta informasi pembayaran. Mitra juga bisa mengaktifkan harga jelang tutup supaya produk tertentu didiskon sebelum toko tutup dan cepat habis. Untuk mitra TerasPlus atau TerasGo, toko bisa punya halaman sendiri dengan URL khusus, misalnya terasusaha.sensrvr.my.id/tokosaya. URL ini bisa diubah satu kali dalam sebulan. Mitra juga punya fitur Promosi, Analitik, serta langganan TerasPlus dan TerasGo untuk membuka fitur dan jangkauan lebih besar.",
  "s07": "TerasUsaha juga dilengkapi panel admin untuk menjaga operasional platform tetap terkontrol. Admin dapat melihat ringkasan KPI, mengelola pengguna, memantau data mitra, produk, dan pesanan, serta menangani transaksi top up TerasPay dengan persetujuan atau penolakan. Admin juga dapat mengatur promosi atau banner, kategori produk, dan pengaturan sistem. Dengan alur yang terhubung dari katalog, pesanan, pembayaran, komunikasi, hingga pengelolaan platform, TerasUsaha membantu pembeli berbelanja lebih nyaman, membantu mitra mengelola usaha lebih rapi, dan membantu admin menjaga layanan tetap berjalan dengan baik.",
  "s08": "TerasUsaha. Bersama mendukung produk lokal, bersama mengembangkan usaha. Sebuah karya dari ArwestCode. Girindhra Luhpari Abdullah, dan Faiz Resta Aryasena. SMA IT Abu Bakar Boarding School Kulon Progo.",
}

BREAK_BEFORE = {'dan','atau','untuk','dengan','agar','lalu','sampai','jadi','serta','ke','di','bisa','juga','yang','mulai','hingga','termasuk','setelah','supaya'}

def split_sentences(text):
    # split into sentence-like parts, keep punctuation attached
    parts = re.split(r'(?<=[.!?])\s+', text.strip())
    out = []
    for p in parts:
        p = p.strip()
        if not p:
            continue
        # split by commas/colons
        chunks = re.split(r'(?<=[,:;])\s+', p)
        for c in chunks:
            c = c.strip()
            if not c:
                continue
            words = c.split()
            while len(words) > 6:
                cut = 5
                for i in range(4, min(7, len(words))):
                    if words[i].lower() in BREAK_BEFORE:
                        cut = i
                        break
                out.append(' '.join(words[:cut]).strip().rstrip(','))
                words = words[cut:]
            if words:
                out.append(' '.join(words).strip().rstrip(','))

    # merge only very tiny orphan (1-2 words) into previous if still short
    merged = []
    for cur in out:
        ws = cur.split()
        if len(ws) <= 2 and merged and len(merged[-1].split()) + len(ws) <= 5:
            merged[-1] = merged[-1].rstrip('.,') + ' ' + cur
        else:
            merged.append(cur)

    # final safety: no chunk longer than 7 words
    final = []
    for m in merged:
        ws = m.split()
        while len(ws) > 7:
            cut = 6
            for j in range(4, min(7, len(ws))):
                if ws[j].lower() in BREAK_BEFORE:
                    cut = j
                    break
            final.append(' '.join(ws[:cut]).strip())
            ws = ws[cut:]
        if ws:
            final.append(' '.join(ws).strip())
    return [f for f in final if f]


def fmt_time(sec):
    if sec < 0: sec = 0
    ms = int(round((sec - int(sec)) * 1000))
    s = int(sec) % 60
    m = (int(sec) // 60) % 60
    h = int(sec) // 3600
    if ms >= 1000:
        ms = 999
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


all_cues = []
for sid, text in scripts.items():
    sc = scene_map[sid]
    offset = sc['audioStartFrame'] / fps
    vo_dur = sc['voDuration']
    chunks = split_sentences(text)
    total_chars = sum(len(c) for c in chunks) or 1
    t = offset
    for i, chunk in enumerate(chunks):
        portion = len(chunk) / total_chars
        dur = vo_dur * portion
        start = t
        end = t + dur - 0.05
        if end <= start:
            end = start + 0.25
        # don't overflow VO window
        end = min(end, offset + vo_dur - 0.02)
        if end <= start:
            end = start + 0.2
        all_cues.append((start, end, chunk))
        t += dur

# avoid overlap
for i in range(len(all_cues) - 1):
    s, e, body = all_cues[i]
    ns, ne, nbody = all_cues[i + 1]
    if e > ns - 0.02:
        all_cues[i] = (s, max(s + 0.2, ns - 0.03), body)

os.makedirs('output', exist_ok=True)
with open('output/final_video.srt', 'w', encoding='utf-8') as f:
    for i, (s, e, body) in enumerate(all_cues, 1):
        f.write(f"{i}\n{fmt_time(s)} --> {fmt_time(e)}\n{body}\n\n")
remotion_cues = [{'start': round(s, 3), 'end': round(e, 3), 'text': body} for s, e, body in all_cues]
os.makedirs('src/data', exist_ok=True)
open('src/data/captions.json', 'w', encoding='utf-8').write(json.dumps(remotion_cues, ensure_ascii=False, indent=2))
print('cues', len(remotion_cues))
