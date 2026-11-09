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
#   docker build --build-arg EXPO_PUBLIC_API_URL=https://api.example.com -t bus-web .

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

# Where the app sends its API calls. Required unless the mock API is used.
ARG EXPO_PUBLIC_API_URL=""
# "true" builds a demo that answers from the in-app mock backend.
ARG EXPO_PUBLIC_USE_MOCK_API="false"
ARG EXPO_PUBLIC_NODE_ENV=production

ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL \
    EXPO_PUBLIC_USE_MOCK_API=$EXPO_PUBLIC_USE_MOCK_API \
    EXPO_PUBLIC_NODE_ENV=$EXPO_PUBLIC_NODE_ENV \
    EXPO_NO_TELEMETRY=1 \
    CI=1

# Fail the build rather than ship an app that cannot reach its API.
RUN test -n "$EXPO_PUBLIC_API_URL" -o "$EXPO_PUBLIC_USE_MOCK_API" = "true" \
    || (echo "EXPO_PUBLIC_API_URL is not set: pass it with --build-arg." && exit 1)

# One Metro worker keeps peak memory low on small build machines.
RUN npx expo export --platform web --clear --max-workers 1

# ---------------------------------------------------------------------------
# Serve
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
