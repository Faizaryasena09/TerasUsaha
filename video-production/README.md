# Video Presentasi TerasUsaha

Project ini menghasilkan video demonstrasi produk TerasUsaha untuk tim ArwestCode.

## Identitas

- Tim: ArwestCode
- Anggota: Girindhra Luhpari Abdullah, Faiz Resta Aryasena
- Sekolah: SMA IT Abu Bakar Boarding School Kulon Progo
- Produk: TerasUsaha

## Output

- `output/final_video.mp4` (video final Full HD)
- `output/final_video.srt` (subtitle Bahasa Indonesia)

## Prasyarat

- Node.js 22+
- npm
- Python 3.11+ (untuk generator voice-over/subtitle/timeline)
- FFmpeg dan FFprobe tersedia di PATH
- Paket Python: `edge-tts`

Instal dependensi Python (jika belum):

```bash
python -m pip install edge-tts
```

Instal dependensi project:

```bash
npm install
```

## Render Video

Perintah utama:

```bash
npm run render:video
```

Perintah ini akan:
1. Membaca metadata voice-over (jika ada).
2. Menghitung ulang timeline dan subtitle.
3. Merender komposisi Remotion menjadi `output/final_video.mp4`.

Jika hanya ingin merender ulang tanpa regenerasi timeline:

```bash
npm run render
```

## Mengubah Narasi

1. Ubah teks narasi di `scripts/generate_voice.py` pada array `segments`.
2. Jalankan:

```bash
python scripts/generate_voice.py
python scripts/build_timeline.py
python scripts/write_timeline_ts.py
python scripts/generate_subtitles.py
```

3. Render ulang:

```bash
npm run render
```

## Mengubah Subtitle

- Subtitle otomatis digenerate ke `output/final_video.srt` dan `src/data/captions.json`.
- Sumber teks subtitle ada di `scripts/generate_subtitles.py`.
- Setelah mengubah teks atau timing, jalankan:

```bash
python scripts/generate_subtitles.py
```

## Mengganti Aset

- Logo: `public/assets/logos/abkp.png` dan `public/assets/logos/uii.png`
- Rekaman aplikasi: `public/assets/video/demo-main.mp4`, `public/assets/video/demo-alt.mp4`, `public/assets/video/demo-terasusaha.mp4`
- Gambar/frame: `public/assets/images/`
- Musik latar: `public/assets/audio/bgm.m4a`
- Voice-over: `public/assets/audio/s01.mp3` sampai `s08.mp3`

Setelah mengganti aset, render ulang video.

## Struktur Penting

- `src/Video.tsx`: susunan timeline utama.
- `src/scenes/`: scene per bagian video.
- `src/components/`: komponen visual (background, frame browser, subtitle).
- `src/data/timeline.ts`: timing scene.
- `src/data/captions.json`: data subtitle on-screen.
- `scripts/`: script voice-over, subtitle, timeline, dan render.

## Catatan

- Video dirender lokal dengan Remotion + FFmpeg (tanpa API berbayar).
- Footage demo menggunakan rekaman aplikasi TerasUsaha yang tersedia di workspace.
- Jika render gagal karena cache Chromium, jalankan ulang `npm run render` setelah memastikan koneksi dan dependensi Remotion lengkap.
