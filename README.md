# Bus Tracking — mobile & web app

One Expo app (iOS, Android, web) for the Bus Tracking .NET API described in
[Bus_Tracking_API_Documentation.md](Bus_Tracking_API_Documentation.md).
Passengers and drivers use the same app and switch with the
**account-type toggle** (Account tab, or the sidebar on desktop). The Driver
side only opens for users whose `/api/v1/me` roles or permissions allow it.
The admin side is built by a separate team and is not part of this app.

| Side | What it does | Main endpoints |
|---|---|---|
| Passenger (no sign-in needed) | Live map of routes, stops and buses; route detail with timetable; stop arrivals (ETA); trip view; alerts. Signed in: favourites and delay subscriptions | `/routes`, `/stops`, `/routes/{id}/vehicles`, `/stops/{id}/arrivals`, `/trips/{id}`, `/alerts`, `/me/favorites`, `/me/subscriptions` |
| Driver | Current trip: start / pause / resume / finish, arrive / skip stops, GPS sharing while running, incident reports; assignments (accept), history | `/driver/*` |

## Run it

```bash
npm install
npm run web               # browser
npx expo run:android      # or run:ios — a development build (MapLibre is native, Expo Go won't work)
```

Set `EXPO_PUBLIC_API_URL` in `.env` to your .NET backend and restart
`expo start` after changing `.env`.

```bash
npm run typecheck   # tsc --noEmit
npm run check       # biome lint + format
npm run export:web  # static web build in dist/ (see Dockerfile + nginx.conf)
```

### Google sign-in on web

Web sign-in opens Google through the API in the current tab. The API sets
its session cookie and redirects to the web app. For a local sign-in build,
run this from the `app` directory in
PowerShell with the API's local database and Google credentials configured:

```powershell
$env:EXPO_PUBLIC_API_URL = 'https://localhost:7100'
npm run export:web
$env:WebApp__Root = (Resolve-Path ./dist).Path
dotnet dev-certs https --trust
dotnet run --project ../api/backend/src/BusTracking.Api --launch-profile https
```

Open `https://localhost:7100`. The Google OAuth client must have
`https://localhost:7100/auth/google/callback` registered as an authorized
redirect URI.

For the separate production hosts, build the web app with
`EXPO_PUBLIC_API_URL=https://busapi.jobfling.com`. Set these variables on
the API service:

```dotenv
WebApp__Origin=https://net-bus.jobfling.com
GOOGLE_REDIRECT_URI=https://busapi.jobfling.com/auth/google/callback
```

Add that exact callback to the Bus Tracking Google OAuth client's
authorized redirect URIs. Keep the app and API on HTTPS hosts under the
same site so the browser sends the session and CSRF cookies.

For a single-origin deployment, leave `EXPO_PUBLIC_API_URL` and
`WebApp__Origin` empty, serve `/auth/*`, `/api/*`, and `/hubs/*` through
the API, and use that public origin for the Google callback.

## Build an Android APK (local, no EAS)

```bash
npm run build:apk              # arm64 phones only: fastest, smallest
npm run build:apk -- --all     # all CPU types (emulators, older phones)
npm run build:apk -- --clean   # regenerate the android/ folder first
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`
(the script prints the path). Copy it to the phone and install it, or run
`adb install -r <path>` with the phone connected.

- **Needs** the Android SDK (`ANDROID_HOME`) and JDK 17. The first build takes
  10–20 minutes; later ones are much faster.
- **`.env` is baked in.** `EXPO_PUBLIC_API_URL` is read at build time, so edit
  `.env` *before* building. Use an API address the
  phone can reach (not `localhost`).
- **Signing:** the release APK uses Expo's default debug key: fine for
  installing yourself, not for the Play Store.
- **Windows only: long paths.** The native C++ build creates paths over 260
  characters and fails with `ninja: error: mkdir(...): No such file or directory`.
  Fix once:
  1. In an Administrator PowerShell:
     `Set-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name LongPathsEnabled -Value 1`,
     then sign out and back in.
  2. The Android SDK's CMake 3.22.1 ships `ninja` 1.10.2, which ignores long
     paths. Copy `%LOCALAPPDATA%\Android\Sdk\cmake\3.31.6\bin\ninja.exe` (ninja
     1.12+) over `...\cmake\3.22.1\bin\ninja.exe` (keep a backup). Install
     CMake 3.31.6 from Android Studio → SDK Manager → SDK Tools if it is missing.
- **MapLibre + Gradle:** `withLibraryBuildConfig.js` (listed in `app.config.ts`)
  turns on `BuildConfig` for library modules; without it the build stops with
  "defaultConfig contains custom BuildConfig fields". `android/` is generated
  and git-ignored, so keep the fix in that plugin.

## Stack

- **Expo SDK 58 / React Native 0.88 / Expo Router** — file-based routes in `src/app`
- **TanStack Query** — every API read/write ([src/api/queries](src/api/queries)); public network data is persisted to device storage so the map opens instantly
- **Zustand** — client state: account mode, driver GPS sharing
- **MapLibre** — `@maplibre/maplibre-react-native` on phones, `maplibre-gl` on web, both drawing [assets/maps/map.json](assets/maps/map.json)
- **SignalR** (`@microsoft/signalr`) — `/hubs/tracking` live updates written straight into the query cache
- **i18next** — Vietnamese only (the spec asks for one language); strings live in `src/i18n/locales/vi.json`
- **Light theme only** — the spec has no dark mode

## Things the API doc leaves open

These are marked "cần chốt" / "API đề xuất" in the doc; the app has one place to change for each:

- **Sign-in on iOS/Android.** Google sign-in runs in the backend (`/auth/google/start`) and sets a cookie. On web that cookie is used directly. On a phone the sign-in browser's cookie is *not* shared with the app, so the backend needs a mobile hand-off (e.g. a one-time code on the `bustracking://auth/callback` redirect). See `signIn()` in [src/features/auth/session.ts](src/features/auth/session.ts).
- **CSRF header name** — `X-CSRF-TOKEN`, in [src/api/client.ts](src/api/client.ts).
- **SignalR method arguments** — sent as objects (`{ routeId }`), in [src/features/realtime/tracking-hub.ts](src/features/realtime/tracking-hub.ts).
- **Notification channel** — only `InApp` exists, so there is no push setup yet.
- **Background GPS** — drivers share location while the app is open; background sharing needs `expo-task-manager`.
