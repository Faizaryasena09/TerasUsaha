# Render Guide - TerasUsaha Demo

## Status saat ini

- Komposisi: `TerasUsahaDemo`
- Durasi: 225,33 detik (3 menit 45 detik)
- Frame: 6760
- FPS: 30
- Resolusi: 1920x1080
- Audio: voice-over per scene + background music
- Subtitle: `output/final_video.srt` dan `src/data/captions.json`

## Masalah yang perlu diperhatikan

Render full sempat gagal dengan error:

```text
ENOSPC: no space left on device, write
```

Artinya storage/temp drive penuh saat Remotion menulis frame sementara. Sebelum render, pastikan ada ruang kosong cukup (disarankan minimal 8-10 GB untuk render full 1080p).

## Cara aman: arahkan folder temp ke drive D

Di PowerShell, jalankan ini sebelum preview/render:

```powershell
$env:TEMP="D:\TerasUsaha\TerasUsaha\video-production\.tmp"
$env:TMP=$env:TEMP
New-Item -ItemType Directory -Force $env:TEMP | Out-Null
```

## Preview (disarankan dulu)

Live preview interaktif:

```powershell
cd D:\TerasUsaha\TerasUsaha\video-production
npm run preview
```

Preview scene ringan (setengah resolusi):

```powershell
npm run preview:opening
npm run preview:intro
npm run preview:problem
npm run preview:overview
npm run preview:buyer
npm run preview:seller
npm run preview:value
npm run preview:closing
```

Preview semua scene:

```powershell
npm run preview:all
```

Preview custom:

```powershell
node scripts/preview-scene.mjs buyer
```

## Cek kode

```powershell
npm run check
```

## Render final (jalankan sendiri setelah preview OK)

Pastikan storage cukup dan temp sudah diarahkan ke D.

```powershell
cd D:\TerasUsaha\TerasUsaha\video-production
$env:TEMP="D:\TerasUsaha\TerasUsaha\video-production\.tmp"
$env:TMP=$env:TEMP
New-Item -ItemType Directory -Force $env:TEMP | Out-Null
npm run render:video
```

Atau manual:

```powershell
npx remotion render src/index.ts TerasUsahaDemo output/final_video.mp4 --codec=h264 --crf=18 --pixel-format=yuv420p --audio-codec=aac --audio-bitrate=192k --concurrency=1
```

## Jika masih gagal karena storage

- Gunakan `--concurrency=1`
- Bersihkan folder `video-production/.tmp` setelah gagal
- Bersihkan cache Remotion lama di `%LOCALAPPDATA%\remotion` bila perlu
- Render per bagian untuk pengecekan, lalu render final setelah storage lega
