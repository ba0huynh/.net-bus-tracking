# Bus Tracking — mobile & web app

One Expo app (iOS, Android, web) for the Bus Tracking .NET API described in
[Bus_Tracking_API_Documentation.md](Bus_Tracking_API_Documentation.md).
Passengers, drivers and admins use the same app and switch with the
**account-type toggle** (Account tab, or the sidebar on desktop). The Driver
and Admin sides only open for users whose `/api/v1/me` roles or permissions
allow them.

| Side | What it does | Main endpoints |
|---|---|---|
| Passenger (no sign-in needed) | Live map of routes, stops and buses; route detail with timetable; stop arrivals (ETA); trip view; alerts. Signed in: favourites and delay subscriptions | `/routes`, `/stops`, `/routes/{id}/vehicles`, `/stops/{id}/arrivals`, `/trips/{id}`, `/alerts`, `/me/favorites`, `/me/subscriptions` |
| Driver | Current trip: start / pause / resume / finish, arrive / skip stops, GPS sharing while running, incident reports; assignments (accept), history | `/driver/*` |
| Admin | Live operations dashboard; trips (generate, assign driver + vehicle, cancel); manage routes, stops, patterns, calendars, trip plans, vehicles, drivers, alerts, users, roles; reports + CSV; audit log | `/admin/*` |

## Run it

```bash
npm install
cp .env.example .env      # mock API is on by default
npm run web               # browser
npx expo run:android      # or run:ios — a development build (MapLibre is native, Expo Go won't work)
```

With `EXPO_PUBLIC_USE_MOCK_API=true` every request is answered by an in-app
mock backend ([src/api/mock](src/api/mock)): three routes in Ho Chi Minh City,
buses moving along them, and a sign-in that gives an account with all three
roles. Set it to `false` and `EXPO_PUBLIC_API_URL` to your backend to use the
real API. Restart `expo start` after changing `.env`.

```bash
npm run typecheck   # tsc --noEmit
npm run check       # biome lint + format
npm run export:web  # static web build in dist/ (see Dockerfile + nginx.conf)
```

## Stack

- **Expo SDK 58 / React Native 0.88 / Expo Router** — file-based routes in `src/app`
- **TanStack Query** — every API read/write ([src/api/queries](src/api/queries)); public network data is persisted to device storage so the map opens instantly
- **Zustand** — client state: account mode, driver GPS sharing
- **MapLibre** — `@maplibre/maplibre-react-native` on phones, `maplibre-gl` on web, both drawing [assets/maps/map.json](assets/maps/map.json) (and `map-dark.json`)
- **SignalR** (`@microsoft/signalr`) — `/hubs/tracking` live updates written straight into the query cache
- **i18next** — Vietnamese (default) and English; follows the user's `preferredLanguage`

## Things the API doc leaves open

These are marked "cần chốt" / "API đề xuất" in the doc; the app has one place to change for each:

- **Sign-in on iOS/Android.** Google sign-in runs in the backend (`/auth/google/start`) and sets a cookie. On web that cookie is used directly. On a phone the sign-in browser's cookie is *not* shared with the app, so the backend needs a mobile hand-off (e.g. a one-time code on the `bustracking://auth/callback` redirect). See `signIn()` in [src/features/auth/session.ts](src/features/auth/session.ts).
- **Web on another domain** needs CORS with credentials and a `SameSite=None; Secure` session cookie.
- **CSRF header name** — `X-CSRF-TOKEN`, in [src/api/client.ts](src/api/client.ts).
- **SignalR method arguments** — sent as objects (`{ routeId }`), in [src/features/realtime/tracking-hub.ts](src/features/realtime/tracking-hub.ts).
- **Notification channel** — only `InApp` exists, so there is no push setup yet.
- **Background GPS** — drivers share location while the app is open; background sharing needs `expo-task-manager`.
