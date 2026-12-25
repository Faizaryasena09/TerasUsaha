# syntax=docker/dockerfile:1
# TerasUsaha — image produksi Next.js 16 + SQLite (node:sqlite)
# Database & upload disk disimpan di volume /app/data.

ARG NODE_VERSION=22-bookworm-slim

# ---------- 1. Dependensi ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---------- 2. Build ----------
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# NEXT_PUBLIC_* di-inline ke bundle klien saat build — ubah sebelum build.
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
# Database sementara khusus build: memastikan /app/data tidak pernah terisi
# data demo/artefak build dan tidak ada kredensial runtime yang ikut ter-bundle.
ENV DATABASE_PATH=/tmp/terasusaha-build.db
ENV SEED_DEMO=false

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- 3. Runtime ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_PATH=/app/data/terasusaha.db

# gosu dipakai entrypoint untuk turun dari root ke user `nextjs` setelah
# menyesuaikan izin /app/data (termasuk saat bind mount ./data dari host).
RUN apt-get update \
 && apt-get install -y --no-install-recommends gosu \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs \
 && mkdir -p /app/data/uploads \
 && chown -R nextjs:nodejs /app/data

# node_modules penuh (termasuk devDependencies) disalin agar `next start`
# dan `scripts/import-legacy.mjs` dapat berjalan tanpa instalasi ulang.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/package-lock.json ./package-lock.json
COPY --from=builder --chown=nextjs:nodejs /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json
# Server kustom Next.js + WebSocket chat internal pada port yang sama (PORT/3000).
COPY --from=builder --chown=nextjs:nodejs /app/server.mjs ./server.mjs
# schema.sql dibaca saat runtime oleh src/lib/db/connection.ts
COPY --from=builder --chown=nextjs:nodejs /app/src/lib/db/schema.sql ./src/lib/db/schema.sql
# Skrip opsional: reset DB & impor data LarisinYuk (jalankan via `docker compose exec`)
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
# Entrypoint: pastikan line ending LF (checkout Windows bisa CRLF) + executable.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && chmod 755 /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Entrypoint berjalan sebagai root -> chown -R /app/data ke nextjs:nodejs ->
# turun ke user `nextjs` lewat gosu -> menjalankan server kustom (Next.js +
# WebSocket chat) dengan Node langsung agar SIGTERM diteruskan dengan benar.
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.mjs"]
