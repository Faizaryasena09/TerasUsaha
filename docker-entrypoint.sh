#!/bin/sh
set -e

# Container dimulai sebagai root hanya untuk menyiapkan folder data (penting
# saat ./data di-bind-mount dari host, karena kepemilikan folder host bisa
# berbeda dari user `nextjs` di dalam image), lalu aplikasi dijalankan sebagai
# user non-root `nextjs`.
DATA_DIR="${DATA_DIR:-/app/data}"

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR/uploads"
  if ! chown -R nextjs:nodejs "$DATA_DIR" 2>/dev/null; then
    echo "[entrypoint] Peringatan: gagal menyesuaikan izin $DATA_DIR. Pastikan folder dapat ditulis oleh UID/GID 1001 (nextjs)." >&2
  fi
  exec gosu nextjs:nodejs "$@"
fi

# Bila container sengaja dijalankan dengan --user non-root, langsung jalankan.
exec "$@"
