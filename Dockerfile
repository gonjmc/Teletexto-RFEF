# syntax=docker/dockerfile:1.7

# -----------------------------------------------------------------------------
# Stage 1: Builder (Node.js LTS — fetches GoalAPI at build time only)
# -----------------------------------------------------------------------------
FROM node:26-alpine AS builder

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Mount GOALAPI_KEY via Docker BuildKit secret so it NEVER persists in layers or docker history.
# Bust cache per CI run so scheduled builds always fetch fresh GoalAPI fixtures/scores
# while keeping the preceding `npm ci` layer cached.
ARG BUILD_CACHE_BUST=1
RUN --mount=type=secret,id=goalapi_key,required=true \
    : "${BUILD_CACHE_BUST}" && GOALAPI_KEY="$(cat /run/secrets/goalapi_key)" npm run build

# -----------------------------------------------------------------------------
# Stage 2: Hardened static runner (non-root nginx-unprivileged on port 8080)
# -----------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:alpine AS runner

# Apply latest Alpine OS security patches (e.g. OpenSSL, brotli, busybox), then drop back to non-root UID 101
ARG BUILD_CACHE_BUST=1
USER root
RUN : "${BUILD_CACHE_BUST}" && apk upgrade --no-cache && rm -rf /var/cache/apk/*

# Apply our hardened read-only-compatible nginx configs and copy static output as root:root (read-only for UID 101)
COPY nginx.conf /etc/nginx/nginx.conf
COPY nginx_security_headers.conf /etc/nginx/security_headers.conf
COPY --from=builder /app/out /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1

USER 101

CMD ["nginx", "-g", "daemon off;"]
