# Build dari root monorepo:
#   docker build -f apps/backend/Dockerfile -t slonest-backend .
# `turbo prune` hanya menyalin backend + paket yang dipakainya (packages/contracts).

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

FROM base AS pruner
RUN npm install -g turbo@^2
COPY . .
RUN turbo prune @slonest/backend --docker

FROM base AS installer
COPY --from=pruner /app/out/json/ .
RUN npm ci --omit=dev
COPY --from=pruner /app/out/full/ .

FROM base AS runner
ENV NODE_ENV=production
COPY --from=installer --chown=node:node /app .
USER node
WORKDIR /app/apps/backend
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/health/live || exit 1
CMD ["node", "src/server.js"]
