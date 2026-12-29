# Multi-stage production Dockerfile for INFLUENCE AI Hono API (@influence-ai/api)
# Compatible with Render Free Web Service (512 MB RAM, $0, no card), Fly.io, Cloud Run, Railway, or self-hosted Docker.
FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/

RUN pnpm install --frozen-lockfile --filter @influence-ai/shared... --filter @influence-ai/api...

COPY packages/shared packages/shared
COPY apps/api apps/api

RUN pnpm --filter @influence-ai/shared build && pnpm --filter @influence-ai/api build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV API_HOST=0.0.0.0

RUN addgroup -S appgroup && adduser -S appuser -G appgroup && corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/

RUN pnpm install --prod --frozen-lockfile --filter @influence-ai/shared... --filter @influence-ai/api...

COPY --from=builder /app/packages/shared/dist packages/shared/dist
COPY --from=builder /app/apps/api/dist apps/api/dist
COPY --from=builder /app/apps/api/drizzle apps/api/drizzle

USER appuser
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3001}/api/v1/health" >/dev/null || exit 1

CMD ["node", "apps/api/dist/index.js"]
