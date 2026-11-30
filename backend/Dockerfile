# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app

# Metadados de release lidos pelo endpoint /api/metrics/devops (métricas DORA)
ARG APP_VERSION=0.0.0-dev
ARG BUILD_SHA=
ARG COMMIT_TIMESTAMP=
ENV APP_VERSION=$APP_VERSION \
    BUILD_SHA=$BUILD_SHA \
    COMMIT_TIMESTAMP=$COMMIT_TIMESTAMP

COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src
COPY database ./database

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node_modules/.bin/tsx", "src/server.ts"]
