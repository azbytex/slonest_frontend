# Slonest PWA (Next.js + Socket.IO custom server)
# Build dari root monorepo:
#   docker build -f apps/frontend/Dockerfile -t slonest-app .
# Biasanya dijalankan lewat docker-compose.prod.yml (lihat docs/deploy.md).

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Ambil hanya workspace frontend + lockfile yang relevan
FROM base AS pruner
RUN npm install -g turbo@^2
COPY . .
RUN turbo prune slonest-pwa --docker

# Install semua dependency lalu build
FROM base AS builder
COPY --from=pruner /app/out/json/ .
RUN npm ci
COPY --from=pruner /app/out/full/ .
# Kunci publik VAPID dibaca saat build (NEXT_PUBLIC_*)
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY=""
ENV NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production
RUN npm run build -w slonest-pwa
# Buang devDependencies sebelum disalin ke image akhir
RUN npm prune --omit=dev

FROM base AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
COPY --from=builder --chown=node:node /app /app
USER node
WORKDIR /app/apps/frontend
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.mjs"]
