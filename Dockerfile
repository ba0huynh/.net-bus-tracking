# syntax=docker/dockerfile:1

# The web build of the app, served as static files by nginx.
#
# `web.output` is "single" in app.config.ts: `expo export` produces one
# index.html plus hashed JS/CSS, and every route is resolved in the browser.
# So nothing runs server-side: the image is nginx and the exported files.
#
# The EXPO_PUBLIC_* values are inlined into the JavaScript at export time, so
# they must be passed as build args (--build-arg), not runtime env vars.
#
#   docker build -t bus-web .

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
FROM node:24-slim AS builder

WORKDIR /app

# Dependencies before the source, so this layer is reused when only code
# changes. `patches/` has to be here already: postinstall runs patch-package.
COPY package.json package-lock.json ./
COPY patches ./patches
RUN npm ci --no-audit --no-fund

COPY . .

# Leave empty when the web app and API are routed through one public origin.
ARG EXPO_PUBLIC_API_URL=""
ARG EXPO_PUBLIC_MAP_TILE_PROXY=/map-tiles/
# "true" builds a demo that answers from the in-app mock backend.
ARG EXPO_PUBLIC_USE_MOCK_API="false"
ARG EXPO_PUBLIC_NODE_ENV=production

ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL \
    EXPO_PUBLIC_MAP_TILE_PROXY=$EXPO_PUBLIC_MAP_TILE_PROXY \
    EXPO_PUBLIC_USE_MOCK_API=$EXPO_PUBLIC_USE_MOCK_API \
    EXPO_PUBLIC_NODE_ENV=$EXPO_PUBLIC_NODE_ENV \
    EXPO_NO_TELEMETRY=1 \
    CI=1

# One Metro worker keeps peak memory low on small build machines.
RUN npx expo export --platform web --clear --max-workers 1

# ---------------------------------------------------------------------------
# Serve
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
