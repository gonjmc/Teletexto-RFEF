# syntax=docker/dockerfile:1.7

# -----------------------------------------------------------------------------
# Stage 1: Builder (Node.js LTS — fetches GoalAPI at build time only)
# -----------------------------------------------------------------------------
FROM node:22-alpine AS builder

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Mount GOALAPI_KEY via Docker BuildKit secret so it NEVER persists in layers or docker history
RUN --mount=type=secret,id=goalapi_key,required=true \
    GOALAPI_KEY="$(cat /run/secrets/goalapi_key)" npm run build

# -----------------------------------------------------------------------------
# Stage 2: Hardened static runner (non-root nginx-unprivileged on port 8080)
# -----------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner

# Remove default site config and apply our hardened read-only-compatible nginx.conf
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=builder --chown=101:101 /app/out /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1

USER 101

CMD ["nginx", "-g", "daemon off;"]
