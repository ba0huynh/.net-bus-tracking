# syntax=docker/dockerfile:1

# The web build of the app, served as static files by nginx.
#
# `web.output` is "single" in app.config.ts: `expo export` produces one
# index.html plus hashed JS/CSS, and every route is resolved in the browser.
# So nothing runs server-side — the image is nginx and the exported files.
#
# Dokploy: Build Type "Dockerfile", context `mobile/`. The EXPO_PUBLIC_* values
# below are inlined into the JavaScript at export time, so they must be set as
# Build Args — as runtime environment variables they arrive too late and the
# app calls "undefined/init".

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

# Where the app sends its API calls. Required.
ARG EXPO_PUBLIC_API_URL
# "production" keeps dev-only behaviour (test ads, dev tools) out of the build.
ARG EXPO_PUBLIC_NODE_ENV=production
# Optional: without both, the deep-link files are skipped and share links open
# in the browser instead of the app. See scripts/generate-deep-links.js.
ARG APPLE_TEAM_ID=""
ARG ANDROID_SHA256_FINGERPRINTS=""
# Browser notifications (web push, through Firebase Cloud Messaging). Optional:
# without all five the web app simply offers no notifications — the profile row
# stays hidden. Values come from the Firebase console (a web app, plus a Web
# Push certificate for the VAPID key); see .env.example. An ARG that is not
# declared here is dropped by Docker, so Dokploy's Build Args never reached
# the export before.
ARG EXPO_PUBLIC_FIREBASE_API_KEY=""
ARG EXPO_PUBLIC_FIREBASE_PROJECT_ID=""
ARG EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=""
ARG EXPO_PUBLIC_FIREBASE_APP_ID=""
ARG EXPO_PUBLIC_FIREBASE_VAPID_KEY=""

ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL \
    EXPO_PUBLIC_NODE_ENV=$EXPO_PUBLIC_NODE_ENV \
    EXPO_PUBLIC_FIREBASE_API_KEY=$EXPO_PUBLIC_FIREBASE_API_KEY \
    EXPO_PUBLIC_FIREBASE_PROJECT_ID=$EXPO_PUBLIC_FIREBASE_PROJECT_ID \
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=$EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID \
    EXPO_PUBLIC_FIREBASE_APP_ID=$EXPO_PUBLIC_FIREBASE_APP_ID \
    EXPO_PUBLIC_FIREBASE_VAPID_KEY=$EXPO_PUBLIC_FIREBASE_VAPID_KEY \
    APPLE_TEAM_ID=$APPLE_TEAM_ID \
    ANDROID_SHA256_FINGERPRINTS=$ANDROID_SHA256_FINGERPRINTS \
    EXPO_NO_TELEMETRY=1 \
    CI=1

# Fail the build rather than ship an app that cannot reach its API.
RUN test -n "$EXPO_PUBLIC_API_URL" \
    || (echo "EXPO_PUBLIC_API_URL is not set — add it under Build Args in Dokploy." && exit 1)

# --max-workers 1: Metro otherwise starts one worker per CPU, each holding its
# own copy of the transform pipeline. On the VPS, beside the services already
# running there, that peak ran the machine out of memory — the kernel killed
# Dokploy mid-build, and Dokploy marks an interrupted deploy "Cancelled" when
# it comes back up. Two workers still did at times; one is the smallest peak.
# Slower, but it finishes.
RUN node scripts/generate-deep-links.js \
    && npx expo export --platform web --clear --max-workers 1

# ---------------------------------------------------------------------------
# Serve
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
